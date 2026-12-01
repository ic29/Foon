; boot.asm - multiboot header + entry. Not that I wrote it carefully for you or anything, hmph!
bits 32
section .multiboot
align 4
    dd 0x1BADB002              ; magic
    dd 0x0                     ; flags
    dd -(0x1BADB002 + 0x0)     ; checksum

section .bss
align 16
stack_bottom:
    resb 16384
stack_top:

section .text
global _start
extern kmain
_start:
    mov esp, stack_top
    call kmain
.hang:                         ; kmain should never return... baka
    cli
    hlt
    jmp .hang
