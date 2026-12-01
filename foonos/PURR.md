# Purr Language Reference

> *I-it's not like I wrote these docs because you asked nicely. Hmph.* =^.^=

Purr is the programming language of **FoonOS**, the browser sandbox OS in `foonos/index.html`.
The FoonOS shell itself (`/system/shell.purr`) is written in Purr, so everything here is
what the OS is built from.

- [Quick start](#quick-start)
- [Syntax basics](#syntax-basics)
- [Values and types](#values-and-types)
- [Variables and scope](#variables-and-scope)
- [Operators](#operators)
- [Control flow](#control-flow)
- [Functions](#functions)
- [Lists](#lists)
- [Maps](#maps)
- [Strings](#strings)
- [Errors](#errors)
- [Built-in functions](#built-in-functions)
- [Writing programs](#writing-programs)
- [The vi editor](#the-vi-editor)
- [How FoonOS uses Purr](#how-foonos-uses-purr)
- [Grammar](#grammar)
- [Limits and gotchas](#limits-and-gotchas)

---

## Quick start

Open `foonos/index.html` in a browser, then:

```
foon:/home> purr
>>> let name = "Foon"
>>> "Hello, " + name
"Hello, Foon"
>>> exit
foon:/home> vi hi.purr          # press i, type code, Esc, then :wq
foon:/home> run hi.purr
```

A complete program:

```
# guess the number, nya
let secret = int(random() * 100) + 1
while true {
  let g = num(input("guess> "))
  if g == nil {
    print("That's not a number, baka.")
    continue
  }
  if g < secret { print("Higher!") }
  else if g > secret { print("Lower!") }
  else {
    print("Correct!")
    break
  }
}
```

---

## Syntax basics

- **Comments** start with `#` and run to the end of the line.
- **Statements** don't need a terminator. Put one per line. `;` is allowed as a separator but never required.
- **Blocks** use braces: `{ ... }`. Braces are required for `if`, `while`, `for` and `fn`, even for a single statement.
- **Names** are letters, digits and `_`, and can't start with a digit. Names are case-sensitive.
- **Keywords:** `let fn return if else while for in break continue true false nil and or not`

Newlines matter in exactly two places (see [gotchas](#limits-and-gotchas)):
1. `(` or `[` at the **start of a new line** is never a call or an index on the previous line.
2. A `return` at the end of a line returns `nil`. The value has to be on the same line as `return`.

---

## Values and types

| Type       | Examples                        | `type(x)`    |
|------------|---------------------------------|--------------|
| number     | `42`, `3.14`, `-7`              | `"number"`   |
| string     | `"hi"`, `'hi'`, `"line\n"`      | `"string"`   |
| bool       | `true`, `false`                 | `"bool"`     |
| nil        | `nil`                           | `"nil"`      |
| list       | `[1, "two", [3]]`               | `"list"`     |
| map        | `{name: "foon", "a b": 1}`      | `"map"`      |
| function   | `fn(x) { return x }`, `print`   | `"function"` |

All numbers are 64-bit floats. `7 / 2` is `3.5`. Use `int()` to drop the fraction.

### Truthiness

`nil`, `false`, `0` and `""` are **falsy**. Everything else is truthy, including `[]` and `{}`.

---

## Variables and scope

```
let x = 10      # create a variable in the current scope
x = x + 1       # change an existing variable
```

- `let` creates a variable in the **current block**. Using `let` again in the same scope replaces the old one.
- Plain `=` updates the nearest existing variable with that name, looking outward through enclosing scopes.
  If no such variable exists, you get an error: `'x' is not defined (use let first, baka)`.
- Every `{ }` block is a new scope, so a variable you `let` inside an `if` disappears afterwards:

```
let total = 0
for n in [1, 2, 3] {
  total = total + n     # updates the outer total
  let tmp = n * 2       # tmp only exists inside this loop body
}
print(total)            # 6
```

---

## Operators

From lowest to highest precedence:

| Precedence | Operators                 | Notes                                          |
|-----------:|---------------------------|------------------------------------------------|
| 1          | `or`                      | short-circuit, returns one of its operands     |
| 2          | `and`                     | short-circuit, returns one of its operands     |
| 2½         | `not x`                   | `not a == b` means `not (a == b)`              |
| 3          | `==` `!=`                 | any types                                      |
| 4          | `<` `>` `<=` `>=`         | numbers, or two strings (dictionary order)     |
| 5          | `+` `-`                   |                                                |
| 6          | `*` `/` `%`               |                                                |
| 7          | `-x`                      | numbers only                                   |
| 8          | `f(x)` `a[i]` `a.name`    | call, index, field                             |

**`+` is special:**
- If either side is a string, both sides are turned into text and glued together: `"n=" + 5` gives `"n=5"`.
- Two lists are joined into a new list: `[1] + [2]` gives `[1, 2]`.
- Otherwise both sides must be numbers.

**Equality:** numbers, strings, bools and `nil` compare by value. Lists, maps and functions compare
by **identity**, so `[1] == [1]` is `false`, but `let a = [1]` makes `a == a` `true`.

**Errors:** dividing or taking `%` by zero is an error. Mixing types, as in `"a" * 2`, is an error.
`%` works like JavaScript's remainder: the result has the sign of the left side.

`and` / `or` return the operand that decided the result, so `let name = input("? ") or "stranger"`
gives `"stranger"` when the input is empty.

---

## Control flow

### if / else if / else

```
if score >= 90 {
  print("A")
} else if score >= 80 {
  print("B")
} else {
  print("try harder, baka")
}
```

### while

```
let i = 0
while i < 3 {
  print(i)
  i = i + 1
}
```

### for ... in

`for` loops over a **list**, the characters of a **string**, or the keys of a **map**:

```
for i in range(5) { print(i) }               # 0 1 2 3 4
for ch in "nya" { print(ch) }                # n y a
for key in {a: 1, b: 2} { print(key) }       # a b
```

The loop works on a copy, so changing the list inside the loop doesn't affect how many times it runs.

### break / continue

`break` leaves the innermost loop, and `continue` skips to its next round. Using either one outside a loop is an error.

---

## Functions

```
fn add(a, b) {
  return a + b
}

let square = fn(x) { return x * x }    # anonymous function as a value

print(add(2, 3), square(4))            # 5 16
```

- `fn name(...) { }` is shorthand for `let name = fn(...) { }`.
- A function without a `return`, or with a bare `return`, gives back `nil`.
- **Missing arguments** become `nil`. **Extra arguments** are ignored.
- Functions are values: you can store them in lists or maps and pass them around.
- **Closures:** a function remembers the variables around it when it was created:

```
fn counter() {
  let n = 0
  return fn() {
    n = n + 1
    return n
  }
}
let c = counter()
c()    # 1
c()    # 2
```

- Recursion works, but stops with an error past about 800 nested calls.

---

## Lists

```
let l = [10, 20, 30]
l[0]          # 10
l[-1]         # 30  (negative counts from the end)
l[99]         # nil (out of range reads give nil)
l[1] = 25     # set an item
l[3] = 40     # setting at exactly len(l) appends
push(l, 50)   # add to the end, returns the list
pop(l)        # remove and return the last item (nil if empty)
insert(l, 0, 5)
len(l)
slice(l, 1, 3)        # items 1 and 2, as a new list
contains(l, 25)       # true
indexof(l, 25)        # 1, or -1 if missing
join(l, ", ")         # "5, 10, 25, 30, 40"
```

Setting an index past the end, other than exactly `len(l)`, is an error.

---

## Maps

Maps hold key → value pairs. **Keys are always strings**: number keys are turned into text.

```
let cat = {name: "Foon", "favorite food": "fish", 1: "one"}
cat.name                 # "Foon"
cat["favorite food"]     # "fish"
cat[1]                   # "one"  (same as cat["1"])
cat.age                  # nil (missing keys give nil)
cat.age = 2              # add or change a key
has(cat, "age")          # true
del(cat, "age")
keys(cat)                # list of keys, in the order they were added
len(cat)                 # number of keys
```

Maps plus functions make simple "objects":

```
let dog = {sound: "woof"}
dog.speak = fn() { print(dog.sound) }
dog.speak()
```

There's no `self` or `this`. Refer to the map by its variable name, like `dog` above.

---

## Strings

- Single or double quotes. Escapes: `\n` (newline), `\t` (tab), `\\`, `\"`, `\'`.
- Strings can span multiple lines.
- Strings are **immutable**: `s[0]` reads a character, but you can't assign to it.

```
let s = "Hello, Foon"
s[0]                        # "H"
len(s)                      # 11
upper(s)  lower(s)  trim("  x  ")
split("a,b,c", ",")         # ["a", "b", "c"]
split("  two   words ")     # ["two", "words"]  (no separator = split on spaces)
replace(s, "Foon", "nya")   # replaces every match
contains(s, "Foo")          # true
startswith(s, "He")  endswith(s, "on")
indexof(s, "Foon")          # 7
slice(s, 0, 5)              # "Hello"
str(42)  num("3.5")  ord("A")  chr(65)
```

---

## Errors

Runtime errors show the line, like `line 4: can't do string * number`.
When a program errors, it stops and the shell prints the message in red.

```
error("something went wrong")      # raise your own error

let err = try(fn() {
  let x = 1 / 0
})
if err != nil { print("caught: " + err) }   # caught: line 2: division by zero...
```

`try(f)` calls `f` with no arguments and returns `nil` if it worked, or the error message if it failed.
There's no `try/catch` syntax, so wrap the risky code in a function.

**Ctrl+C** stops a running program with the error `interrupted (Ctrl+C)`.

---

## Built-in functions

### Output and input
| Function | Description |
|---|---|
| `print(a, b, ...)` | Prints the values separated by spaces, then a newline |
| `printc(color, ...)` | Like `print`, in a color: `white green pink cyan yellow red blue orange gray` |
| `input(prompt)` | Waits for the user to type a line, and returns it as a string |
| `clear()` | Clears the screen |
| `color(name)` | Sets the default text color. Returns `false` for an unknown name |
| `colors()` | List of the color names |

### Types and conversion
| Function | Description |
|---|---|
| `type(x)` | `"number" "string" "bool" "nil" "list" "map" "function"` |
| `str(x)` | Turns a value into text (strings stay as they are) |
| `repr(x)` | Text the way the REPL shows it (strings get quotes) |
| `num(x)` | Turns text into a number, or `nil` if it isn't one |
| `int(n)` `round(n)` `abs(n)` `sqrt(n)` | Number helpers (`int` cuts off the fraction) |
| `random()` | A random number from 0 up to (not including) 1 |

### Collections
| Function | Description |
|---|---|
| `len(x)` | Length of a string or list, or number of keys in a map |
| `range(end)` / `range(start, end)` / `range(start, end, step)` | List of numbers. `end` isn't included |
| `push(l, x)` `pop(l)` `insert(l, i, x)` | Change a list in place |
| `slice(x, start, end)` | Part of a list or string. Leave out `end` to go to the end |
| `contains(x, item)` `indexof(x, item)` | Search a list, string, or map keys |
| `join(list, sep)` `split(str, sep)` | Join list items into one string, or split a string into a list |
| `keys(m)` `has(m, k)` `del(m, k)` | Map helpers |

### Strings
`upper` `lower` `trim` `startswith` `endswith` `replace` `chr` `ord` (see [Strings](#strings))

### Running code
| Function | Description |
|---|---|
| `eval(src)` | Works out the value of **one expression** given as a string: `eval("2 * (3 + 4)")` → `14` |
| `exec(src)` | Runs statements in the shared REPL session. Returns the last expression's value and prints errors |
| `error(msg)` | Raises an error |
| `try(f)` | Calls `f`. Returns `nil` on success or the error message |

### Time
| Function | Description |
|---|---|
| `sleep(ms)` | Pauses for that many milliseconds |
| `now()` | Current date and time as text |
| `time()` | Milliseconds since 1970 (useful for timing code) |

### Files
Paths can be absolute (`/home/x.txt`) or relative to the current folder, and `..` and `.` work.
Files are saved in **this browser only**.

| Function | Returns |
|---|---|
| `fs_read(path)` | The file's text, or `nil` |
| `fs_write(path, text)` | `true`, or `false` if the folder doesn't exist or the path is a folder |
| `fs_list(path)` | Sorted list of names in a folder, or `nil` |
| `fs_mkdir(path)` | `true`, or `false` if it already exists or the parent is missing |
| `fs_rm(path)` | `true`/`false`. Deletes folders with everything inside. Never deletes `/` |
| `fs_exists(path)` `fs_isdir(path)` | `true`/`false` |
| `chdir(path)` | Changes the current folder. Returns `true`/`false` |
| `getcwd()` | The current folder |

### System
| Function | Description |
|---|---|
| `edit(path)` | Opens the vi editor and waits until you quit it |
| `run(path, args)` | Runs another Purr program with a list of arguments. Returns `true`/`false` |
| `reboot()` | Restarts FoonOS (reloads `/system/shell.purr`) |
| `halt()` | Stops the system |
| `reset_fs()` | Wipes the sandbox back to the default files |

---

## Writing programs

A program is any `.purr` file. Each run starts fresh: its own variables, plus all the built-ins.

- **Arguments:** the words after the program name arrive in the list `args`.
  `run fib.purr 12` gives `args == ["12"]`. They're always strings, so use `num()` for numbers.
- **Ways to run it:**
  - `run path/to/prog.purr arg1 arg2`
  - `prog.purr arg1` (any name ending in `.purr` that exists)
  - Save it as `/bin/NAME.purr` and just type `NAME`. This is how you add your own commands.

```
# /bin/shout.purr  ->  use it as:  shout hello there
if len(args) == 0 {
  print("shout what, baka?")
} else {
  printc("yellow", upper(join(args, " ")) + "!!!")
}
```

---

## The vi editor

`vi <file>` opens a small vim-like editor. It colors Purr code in `.purr` files.

| Mode | Keys |
|---|---|
| **NORMAL** | `h j k l` or arrows move · `w` / `b` next or previous word · `0` / `$` start or end of line · `gg` / `G` top or bottom |
| | `i` `a` `I` `A` start typing · `o` / `O` new line below or above |
| | `x` delete character · `dd` cut line · `yy` copy line · `p` / `P` paste below or above · `u` undo |
| **INSERT** | Type normally. Enter keeps the indentation (and adds more after `{`). Typing `}` on an empty line moves it back. Tab inserts 2 spaces. **Esc** goes back to NORMAL |
| **`:` commands** | `:w` save · `:w NAME` save as · `:q` quit · `:q!` quit without saving · `:wq` / `:x` save and quit · `:42` go to line 42 |

On phones, use the **ESC** button in the top-right corner.

---

## How FoonOS uses Purr

```
┌───────────────────────────────────────────────┐
│  /system/shell.purr   ← the OS, written in Purr │
│  /bin/*.purr          ← commands you can add    │
├───────────────────────────────────────────────┤
│  JS kernel: screen, keyboard, files, vi,       │
│  Purr interpreter, built-ins ("syscalls")      │
└───────────────────────────────────────────────┘
```

- When it boots, the kernel runs `/system/shell.purr`. Every shell command (`ls`, `cd`, `cat`, `help`, ...)
  is a Purr function registered with `cmd(name, help, fn)`.
- You can change the OS from inside itself: `vi /system/shell.purr`, then `reboot`.
- If the shell fails to load or crashes, the kernel prints a **KERNEL PANIC** and boots **safe mode**
  with the original built-in shell, so you can fix your copy.

Example: adding a command straight into the shell:

```
cmd("hi", "say hi", fn(a) {
  print("H-hi... not that I wanted to see you.")
})
```

---

## Grammar

```
program    := statement*
statement  := "let" NAME "=" expr
            | "fn" NAME params block
            | "return" expr?                 # expr must be on the same line
            | "if" expr block ("else" (ifstmt | block))?
            | "while" expr block
            | "for" NAME "in" expr block
            | "break" | "continue"
            | target "=" expr                # target: NAME, x[i], x.name
            | expr
block      := "{" statement* "}"
params     := "(" (NAME ("," NAME)*)? ")"
expr       := standard precedence climbing, see Operators
postfix    := primary ( "(" args ")" | "[" expr "]" | "." NAME )*
primary    := NUMBER | STRING | "true" | "false" | "nil" | NAME
            | "(" expr ")" | "[" (expr ("," expr)*)? "]"
            | "{" (key ":" expr ("," key ":" expr)*)? "}"     # key: NAME | STRING | NUMBER
            | "fn" params block
```

Trailing commas are allowed in lists, maps, calls and parameter lists.

---

## Limits and gotchas

- **Don't start a line with `(` or `[`** to continue the previous line. That's always a new statement.
- **`return` with its value on the next line returns `nil`.** Keep the value on the same line.
- **No `in` operator** for checking membership. Use `contains(x, item)`.
- **No `+=`, `++`, `elif`, classes, imports, or `try/catch` syntax** (use the `try()` built-in).
- **Lists and maps are shared, not copied:** `let b = a` means both names point at the same list.
  Copy with `slice(a, 0)`.
- **Speed:** Purr pauses briefly between steps so the page stays responsive. Heavy loops are slow,
  and `fib(25)` takes a few seconds.
- **Recursion limit** is about 800 nested calls. `range()` refuses to make more than 1,000,000 numbers.
- **Files live in your browser's local storage.** Clearing site data wipes them, and other devices don't see them.
- Purr runs in the browser version only. The bare-metal kernel in `kernel/` doesn't run Purr yet.
