// A small Windows game for the playtester's own tests: a green square the arrow
// keys move, and Escape closes it. FAULT breaks it on purpose.
// Build: x86_64-w64-mingw32-gcc -O1 -mwindows -o game.exe game.c -lgdi32
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <windows.h>

static const char *fault = "";
static int x = 320, frames = 0, pressed = 0, drops = 0;
static HBITMAP canvas;
static HDC memory;

static int is(const char *name) { return strcmp(fault, name) == 0; }

static void box(int left, int top, int right, int bottom, COLORREF color) {
  RECT at = {left, top, right, bottom};
  HBRUSH brush = CreateSolidBrush(color);
  FillRect(memory, &at, brush);
  DeleteObject(brush);
}

static void step(HWND window) {
  frames++;
  if (frames > 60) {
    if (is("crash")) *(volatile int *)0 = 1;
    if (is("crash-code")) ExitProcess(0xC0000005);
    if (is("exit")) exit(3);
    if (is("freeze")) for (;;) Sleep(1000);
    if (is("exception") && frames == 61) {
      fprintf(stderr, "Unhandled exception: broken on purpose\n");
      fflush(stderr);
    }
    if (is("leak")) memset(malloc(400000), 1, 400000);
    if (is("loses-front") && frames == 90) ShowWindow(window, SW_MINIMIZE);
  }
  if (is("grabs-mouse")) {
    RECT at;
    GetClientRect(window, &at);
    MapWindowPoints(window, NULL, (POINT *)&at, 2);
    ClipCursor(&at);
  }
  if (!is("deaf") && GetForegroundWindow() == window) {
    if (GetAsyncKeyState(VK_LEFT) & 0x8000) x = max(20, x - 5);
    if (GetAsyncKeyState(VK_RIGHT) & 0x8000) x = min(620, x + 5);
  }
  if (is("slow")) Sleep(110);
  drops = (drops + 3) % 480;
  box(0, 0, 640, 480, RGB(17, 34, 51));
  if (!is("blank")) {
    box(100, drops, 112, drops + 12, RGB(255, 204, 0));
    if (pressed) box(200, 0, 640, 120, RGB(255, 0, 255));
    box(x - 20, 440, x + 20, 460, RGB(0, 255, 0));
  }
  HDC screen = GetDC(window);
  BitBlt(screen, 0, 0, 640, 480, memory, 0, 0, SRCCOPY);
  ReleaseDC(window, screen);
}

static LRESULT CALLBACK hear(HWND window, UINT message, WPARAM w, LPARAM l) {
  switch (message) {
    case WM_TIMER: step(window); return 0;
    case WM_KEYDOWN: if (w == VK_ESCAPE && !is("stays")) DestroyWindow(window); return 0;
    case WM_LBUTTONDOWN: pressed = 1; return 0;
    case WM_CLOSE: if (!is("stays")) DestroyWindow(window); return 0;
    case WM_DESTROY: PostQuitMessage(0); return 0;
  }
  return DefWindowProcA(window, message, w, l);
}

int WINAPI WinMain(HINSTANCE own, HINSTANCE before, LPSTR line, int show) {
  (void)before; (void)line; (void)show;
  if (getenv("FAULT")) fault = getenv("FAULT");
  printf("seed %s\n", getenv("HEYGM_SEED") ? getenv("HEYGM_SEED") : "none");
  fflush(stdout);
  if (is("no-window")) { Sleep(60000); return 0; }
  WNDCLASSA kind = {0};
  kind.lpfnWndProc = hear;
  kind.hInstance = own;
  kind.lpszClassName = "HeyGMTestGame";
  RegisterClassA(&kind);
  RECT size = {0, 0, 640, 480};
  DWORD style = WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX;
  AdjustWindowRect(&size, style, FALSE);
  HWND window = CreateWindowA("HeyGMTestGame", "Square", style, 80, 60, size.right - size.left,
                              size.bottom - size.top, NULL, NULL, own, NULL);
  HDC screen = GetDC(window);
  memory = CreateCompatibleDC(screen);
  canvas = CreateCompatibleBitmap(screen, 640, 480);
  SelectObject(memory, canvas);
  ReleaseDC(window, screen);
  ShowWindow(window, SW_SHOW);
  SetForegroundWindow(window);
  SetTimer(window, 1, 16, NULL);
  MSG message;
  while (GetMessageA(&message, NULL, 0, 0) > 0) {
    TranslateMessage(&message);
    DispatchMessageA(&message);
  }
  return 0;
}
