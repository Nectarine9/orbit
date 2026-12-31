#include "scene.cpp"
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <sys/resource.h>
extern "C" size_t WebPEncodeRGBA(const unsigned char *, int, int, int, float,
                                 unsigned char **);
extern "C" void WebPFree(void *);
int main(int argc, char **argv) {
  if (argc != 16)
    return 1;
  float p[14];
  for (int i = 0; i < 14; i++)
    p[i] = atof(argv[i + 1]);
  int n = p[2];
  if (n > 1536 || n < 1)
    return 2;
  auto start = clock();
  auto pixels = render(p[0], p[1], n, p[3], p[4], p[5], p[6], p[7], p[8], p[9],
                       p[10], p[11], p[12], p[13]);
  auto mid = clock();
  unsigned char *bytes = nullptr;
  auto count = WebPEncodeRGBA(pixels, n, n, n * 4, 86, &bytes);
  auto end = clock();
  if (!count)
    return 3;
  rusage usage{};
  getrusage(RUSAGE_SELF, &usage);
  printf("%.2f,%.2f,%lu,%ld\n", 1000. * (mid - start) / CLOCKS_PER_SEC,
         1000. * (end - mid) / CLOCKS_PER_SEC, count, usage.ru_maxrss);
  auto file = fopen(argv[15], "wb");
  if (!file)
    return 4;
  fwrite(bytes, 1, count, file);
  fclose(file);
  WebPFree(bytes);
}
