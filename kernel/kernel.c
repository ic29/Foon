/* kernel.c - FoonOS: a tiny kernel that only has a command prompt.
 * I-it's not like I made it cute on purpose. Nya~ */
#include <stdint.h>
#include <stddef.h>

#define VGA_W 80
#define VGA_H 25
static volatile uint16_t *const vga = (uint16_t *)0xB8000;
static int cur_x, cur_y;
static uint8_t color = 0x0F;
static uint32_t ticks_fake;

static inline void outb(uint16_t p, uint8_t v) { __asm__ volatile("outb %0,%1" ::"a"(v), "Nd"(p)); }
static inline uint8_t inb(uint16_t p) { uint8_t r; __asm__ volatile("inb %1,%0" : "=a"(r) : "Nd"(p)); return r; }

static size_t kstrlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int kstrcmp(const char *a, const char *b) { while (*a && *a == *b) a++, b++; return (uint8_t)*a - (uint8_t)*b; }
static int kstrncmp(const char *a, const char *b, size_t n) {
    while (n && *a && *a == *b) a++, b++, n--;
    return n ? (uint8_t)*a - (uint8_t)*b : 0;
}

static void move_cursor(void) {
    uint16_t pos = cur_y * VGA_W + cur_x;
    outb(0x3D4, 14); outb(0x3D5, pos >> 8);
    outb(0x3D4, 15); outb(0x3D5, pos & 0xFF);
}

static void clear(void) {
    for (int i = 0; i < VGA_W * VGA_H; i++) vga[i] = (uint16_t)color << 8 | ' ';
    cur_x = cur_y = 0;
    move_cursor();
}

static void scroll(void) {
    for (int i = 0; i < VGA_W * (VGA_H - 1); i++) vga[i] = vga[i + VGA_W];
    for (int i = VGA_W * (VGA_H - 1); i < VGA_W * VGA_H; i++) vga[i] = (uint16_t)color << 8 | ' ';
    cur_y = VGA_H - 1;
}

static void putc(char c) {
    if (c == '\n') { cur_x = 0; cur_y++; }
    else if (c == '\b') {
        if (cur_x > 0) cur_x--;
        vga[cur_y * VGA_W + cur_x] = (uint16_t)color << 8 | ' ';
    } else {
        vga[cur_y * VGA_W + cur_x] = (uint16_t)color << 8 | (uint8_t)c;
        if (++cur_x >= VGA_W) { cur_x = 0; cur_y++; }
    }
    if (cur_y >= VGA_H) scroll();
    move_cursor();
}

static void puts(const char *s) { while (*s) putc(*s++); }

static void putu(uint32_t v) {
    char buf[11]; int i = 10; buf[i] = 0;
    do { buf[--i] = '0' + v % 10; v /= 10; } while (v);
    puts(&buf[i]);
}

/* US QWERTY scancode set 1 -> ASCII. Hmph, keyboards are so needy. */
static const char keymap[128] = {
    0, 27, '1','2','3','4','5','6','7','8','9','0','-','=','\b',
    '\t','q','w','e','r','t','y','u','i','o','p','[',']','\n',
    0, 'a','s','d','f','g','h','j','k','l',';','\'','`',
    0, '\\','z','x','c','v','b','n','m',',','.','/', 0,
    '*', 0, ' ',
};
static const char keymap_shift[128] = {
    0, 27, '!','@','#','$','%','^','&','*','(',')','_','+','\b',
    '\t','Q','W','E','R','T','Y','U','I','O','P','{','}','\n',
    0, 'A','S','D','F','G','H','J','K','L',':','"','~',
    0, '|','Z','X','C','V','B','N','M','<','>','?', 0,
    '*', 0, ' ',
};

static char getch(void) {
    static int shift;
    for (;;) {
        while (!(inb(0x64) & 1)) ticks_fake++;   /* polling, since no IRQs. I'm waiting for YOU, nya */
        uint8_t sc = inb(0x60);
        if (sc == 0x2A || sc == 0x36) { shift = 1; continue; }
        if (sc == 0xAA || sc == 0xB6) { shift = 0; continue; }
        if (sc & 0x80) continue;                 /* key release */
        char c = shift ? keymap_shift[sc] : keymap[sc];
        if (c) return c;
    }
}

static void readline(char *buf, size_t max) {
    size_t n = 0;
    for (;;) {
        char c = getch();
        if (c == '\n') { putc('\n'); buf[n] = 0; return; }
        if (c == '\b') { if (n) { n--; putc('\b'); } continue; }
        if (n + 1 < max && c >= ' ') { buf[n++] = c; putc(c); }
    }
}

static void reboot(void) {
    while (inb(0x64) & 2) ;
    outb(0x64, 0xFE);                            /* pulse CPU reset line */
    for (;;) __asm__ volatile("hlt");
}

static void cmd_help(void) {
    puts("Commands (don't make me repeat myself, baka):\n"
         "  help          - this list\n"
         "  echo <text>   - say something\n"
         "  clear         - wipe the screen\n"
         "  color <0-15>  - change text color\n"
         "  about         - about FoonOS\n"
         "  uptime        - fake-ish idle loop counter\n"
         "  meow          - ...you know what it does\n"
         "  reboot        - restart the machine\n"
         "  halt          - stop the CPU\n");
}

static void run(char *line) {
    while (*line == ' ') line++;
    if (!*line) return;
    if (!kstrcmp(line, "help")) cmd_help();
    else if (!kstrncmp(line, "echo", 4) && (line[4] == ' ' || !line[4])) { puts(line[4] ? line + 5 : ""); putc('\n'); }
    else if (!kstrcmp(line, "clear")) clear();
    else if (!kstrncmp(line, "color ", 6)) {
        uint32_t v = 0; const char *p = line + 6;
        while (*p >= '0' && *p <= '9') v = v * 10 + (*p++ - '0');
        if (v == 0 || v > 15) puts("Pick 1-15. Black on black? Are you trying to blind yourself?!\n");
        else color = (uint8_t)v;
    }
    else if (!kstrcmp(line, "about")) puts("FoonOS 0.1 - 32-bit x86, multiboot, VGA text mode, PS/2 keyboard.\nIt only has a command prompt. It's enough, okay?!\n");
    else if (!kstrcmp(line, "uptime")) { puts("Idle polls: "); putu(ticks_fake); putc('\n'); }
    else if (!kstrcmp(line, "meow")) puts(" /\\_/\\\n( o.o )  nya~\n > ^ <\n");
    else if (!kstrcmp(line, "reboot")) reboot();
    else if (!kstrcmp(line, "halt")) { puts("Fine, I'll sleep. Not because you told me to. Zzz...\n"); for (;;) __asm__ volatile("cli; hlt"); }
    else { puts("Unknown command: "); puts(line); puts("\nType 'help', baka.\n"); }
}

void kmain(void) {
    clear();
    color = 0x0D;
    puts("FoonOS v0.1  =^.^=\n");
    color = 0x0F;
    puts("W-welcome... it's not like I booted just for you. Type 'help'.\n\n");
    char line[128];
    for (;;) {
        color = 0x0A; puts("foon> "); color = 0x0F;
        readline(line, sizeof line);
        run(line);
        (void)kstrlen;
    }
}
