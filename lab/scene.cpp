// Orbit field renderer. The vector, hash and rotated octave scheme follow
// ../worlds.cpp.
using U = unsigned;
struct V {
  float x, y, z;
  V operator+(V a) const { return {x + a.x, y + a.y, z + a.z}; }
  V operator*(float a) const { return {x * a, y * a, z * a}; }
  float dot(V a) const { return x * a.x + y * a.y + z * a.z; }
  V norm() const { return *this * (1 / __builtin_sqrtf(dot(*this))); }
};
constexpr float deg = .01745329252f;
float sn(float a) { return __builtin_sinf(a); }
float cs(float a) { return __builtin_cosf(a); }
float ab(float a) { return __builtin_fabsf(a); }
float sq(float a) { return a * a; }
float sat(float a) { return a < 0 ? 0 : a > 1 ? 1 : a; }
float ramp(float a) {
  a = sat(a);
  return a * a * (3 - 2 * a);
}
template <class T> T mix(T a, T b, float t) { return a * (1 - t) + b * t; }
float hash(U a) {
  a ^= a >> 16;
  a *= 0x7feb352d;
  a ^= a >> 15;
  a *= 0x846ca68b;
  a ^= a >> 16;
  return a * (1.f / 4294967296.f);
}
float noise(float x, float y) {
  int i = __builtin_floorf(x), j = __builtin_floorf(y);
  U a = i + 8191u * j;
  float u = ramp(x - i), v = ramp(y - j);
  return mix(mix(hash(a), hash(a + 1), u),
             mix(hash(a + 8191), hash(a + 8192), u), v);
}
float fb(float x, float y, int n = 6) {
  float b = 1, s = 0;
  for (int i = 0; i < n; i++) {
    s += b * (noise(x, y) - .5f);
    b *= .54f;
    float t = x;
    x = 1.61f * x + 1.23f * y + 18;
    y = 1.61f * y - 1.23f * t;
  }
  return s;
}
V sphere(float lon, float lat) {
  return {sn(lon) * cs(lat), sn(lat), cs(lon) * cs(lat)};
}
V thermal(float t) {
  V a = mix(V{13, 12, 45}, V{102, 36, 144}, sat(t * 2.7f));
  a = mix(a, V{247, 73, 55}, sat((t - .34f) * 2.6f));
  return mix(a, V{255, 244, 151}, sat((t - .7f) * 3.34f));
}
static unsigned char rgba[1536 * 1536 * 4];
// Input angles in degrees. Camera looks toward the subpoint, then pitches
// toward north.
extern "C" unsigned char *render(int w, int mode, int n, float hours, float lon,
                                 float lat, float alt, float pitch, float roll,
                                 float fov, float strength, float stormX,
                                 float stormY, float sunLon) {
  lon *= deg;
  lat *= deg;
  pitch *= deg;
  roll *= deg;
  V up = sphere(lon, lat), east = {cs(lon), 0, -sn(lon)},
    north = sphere(lon, lat + 90 * deg);
  V origin = up * (1 + alt), look = up * (-cs(pitch)) + north * sn(pitch),
    vert = north * cs(pitch) + up * sn(pitch);
  V right = east * cs(roll) + vert * sn(roll),
    top = vert * cs(roll) + east * (-sn(roll));
  V sun = sphere(sunLon * deg, .39f), lag = sphere(sunLon * deg + .55f, .39f);
  float scale = sn(fov * deg * .5f) / cs(fov * deg * .5f), h = hours,
        wind = hours * .009f;
  float twist = sn(h * .18f), turn = cs(h * .18f);
  for (int j = 0; j < n; j++)
    for (int i = 0; i < n; i++) {
      float x = (2 * i + 1 - n) * scale / n, y = (n - 2 * j - 1) * scale / n;
      V ray = (look + right * x + top * y).norm();
      float b = -origin.dot(ray), disc = b * b - alt * (2 + alt);
      float grain = hash(i + 8191u * j) - .5f;
      V c = {3, 8, 15};
      if (disc > 0 && b > 0) {
        float mu = __builtin_sqrtf(disc);
        V p = origin + ray * (b - mu);
        // Oblique solid-coordinate fields stay continuous at the date line.
        float u = p.x + .43f * (p.z - 1) + w * 13, v = p.y + .32f * (p.z - 1);
        float warp = fb(u * 6 + 7, v * 6),
              g = fb(14 * u + warp, 14 * v - warp, 8),
              detail = fb(61 * u + g, 61 * v + warp, 6);
        float light = p.dot(sun), day = __builtin_sqrtf(sat(light)),
              heat = .26f + .4f * sat(p.dot(lag)) - .12f * ab(p.y);
        float mat = 0, cloud = 0, lava = 0, rough = 0, relief = 0;
        V base = {}, falseRGB = {};
        if (w == 0) {
          float shelf =
              ab(p.y) - .215f + .19f * g + .043f * detail + .04f * warp;
          mat = ramp(210 * shelf + .5f);
          float shoal = ramp(1 + 14 * shelf);
          float ridge = fb(180 * u + g, 180 * v + g, 4);
          relief = sat(.7f + .37f * detail + .22f * ridge + .24f * g);
          base = mix(mix(V{4, 30, 58}, V{16, 147, 156}, shoal),
                     V{203, 238, 247} * relief, mat);
          base = base * (1 + .22f * g + .12f * detail);
          float glitter = sat((sun + ray * (-1)).norm().dot(p));
          base = base + V{154, 184, 202} * (sq(sq(sq(sq(sq(glitter))))) *
                                            (1 - mat) * (.55f + .35f * ridge));
          heat -= .23f * mat;
          rough = .11f + .55f * mat + .12f * detail;
          falseRGB = mix(V{8, 19, 57}, V{45, 175, 174}, shoal);
          falseRGB = mix(falseRGB, V{89, 233, 253} * relief, mat);
          float dx = p.x - stormX, dy = p.y - stormY;
          float rad =
              __builtin_sqrtf(dx * dx + dy * dy) / (.055f + .145f * strength);
          float a = 3.8f / (.52f + rad) + .09f * detail + .17f * warp;
          float ca = cs(a) * turn - sn(a) * twist,
                sa = sn(a) * turn + cs(a) * twist;
          float xx = dx * ca - dy * sa, yy = dy * ca + dx * sa;
          float billow = fb(xx * 32 + detail * .3f, yy * 43 + detail * .25f, 7);
          float bands = fb(12 * xx, 56 * yy + billow * 1.7f, 7);
          float eye = ramp((rad - .065f) * 23);
          float storm = strength * eye * ramp(1.65f - rad + .42f * bands) *
                        sat(1.34f - rad * .88f + .79f * bands + .52f * billow) *
                        ramp(3 * p.z);
          float cirrus =
              fb(13 * u + warp - wind, 25 * v + g * .69f + wind * .5f, 8);
          cloud = sat(storm +
                      .72f * ramp((cirrus - .21f) * 2.5f) *
                          (1 - strength * ramp(1 - rad)) +
                      .07f * sat(detail));
          rough += .16f * storm * (1 - mat);
          base = base * (1 - .25f * sat(cloud * 4));
          heat = mix(heat, .11f + .08f * billow, cloud);
        } else if (w == 1) {
          float crack = ab(g + .15f * detail + .075f * warp);
          float vent =
              sat(1 - 4 * __builtin_sqrtf(p.x * p.x + sq(p.y - .08f))) *
              sat(p.z * 5);
          lava = sq(sat(1 - crack * 23)) * sat(.05f + 3 * vent * strength);
          mat = ramp(.45f + g + detail * .64f);
          rough = .48f + .4f * detail;
          relief = sat(.57f + .44f * detail + .32f * g);
          base = mix(V{63, 52, 54}, V{181, 123, 91}, mat) * relief;
          falseRGB = mix(V{44, 54, 113}, V{225, 106, 48}, mat);
          cloud = vent * strength * ramp(.35f + fb(21 * u - wind, 41 * v));
          heat += .26f * lava + .38f * vent * strength + .44f * lava * strength;
        } else {
          float t = p.y + .028f * warp + .013f * g + .004f * detail;
          mat = ramp(.46f + fb(t * 28, t * 9, 7) + .18f * detail);
          base =
              mix(V{104, 58, 44}, V{253, 221, 172}, mat) * (1 + .18f * detail);
          falseRGB = mix(V{75, 33, 117}, V{242, 163, 84}, mat);
          heat += .23f * (1 - mat);
          rough = .22f + .58f * mat;
          relief = .5f + detail * .3f;
        }
        if (mode == 1)
          c = thermal(sat(heat));
        else if (mode == 2) {
          float slope = fb(61 * u + g + .06f, 61 * v + warp + .02f, 6) - detail;
          float incidence = sat(.12f + .65f * mu + 1.7f * slope);
          float shadow = ramp(.85f + 3 * slope + .27f * relief);
          float intensity = (.09f + rough) * (.35f + incidence) * shadow *
                            (1 + .81f * grain + .34f * detail);
          c = V{215, 229, 224} * intensity;
        } else {
          V haze = w == 1   ? V{245, 81, 32}
                   : w == 2 ? V{247, 179, 99}
                            : V{63, 160, 251};
          float rim = sq(1 - mu);
          V clouds = mode == 0 ? V{254, 253, 248} : V{250, 91, 133};
          c = mix(mode == 0 ? base : falseRGB, clouds * (.94f + .16f * detail),
                  cloud) *
              (.075f + .95f * day);
          c = c + V{255, 76, 8} * (lava * 1.85f) +
              haze * ((.028f + .69f * rim) * (.19f + day));
          c = c + V{219, 243, 255} * (sq(rim) * day * .46f);
        }
      } else {
        if (grain > .49955f)
          c = V{125, 155, 172} * (.35f + hash(i + 957u * j));
        if (b > 0 && mode == 0)
          c = c + (w == 0 ? V{51, 142, 250} : V{208, 79, 38}) *
                      sq(sat(1 + disc * 42));
      }
      // Intersect Aurelia's thin annulus in front of the visible sphere.
      if (w == 2 && ab(ray.y) > .0001f) {
        float t = -origin.y / ray.y;
        V q = origin + ray * t;
        float r = __builtin_sqrtf(q.dot(q));
        if (t > 0 && (disc < 0 || t < b - __builtin_sqrtf(disc)) && r > 1.22f &&
            r < 2.24f) {
          float density =
              (r > 1.89f && r < 1.97f ? .05f : .72f) + .32f * fb(5, r * 123);
          c = mix(c,
                  mode == 1   ? thermal(.21f)
                  : mode == 2 ? V{202, 211, 210}
                              : V{229, 191, 141},
                  sat(density));
        }
      }
      int k = (j * n + i) * 4;
      float channels[] = {c.x, c.y, c.z};
      for (float channel : channels)
        rgba[k++] = (unsigned char)(255 * sat((channel + grain * 4) / 255));
      rgba[k] = 255;
    }
  return rgba;
}
