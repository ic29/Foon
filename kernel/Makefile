CFLAGS = -m32 -ffreestanding -fno-pie -fno-stack-protector -nostdlib -O2 -Wall -Wextra -fno-builtin
foon.bin: boot.o kernel.o linker.ld
	ld -m elf_i386 -T linker.ld -o $@ boot.o kernel.o
boot.o: boot.asm
	nasm -f elf32 $< -o $@
kernel.o: kernel.c
	gcc $(CFLAGS) -c $< -o $@
run: foon.bin
	qemu-system-i386 -kernel foon.bin
clean:
	rm -f *.o foon.bin
.PHONY: run clean
