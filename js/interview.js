(function () {
  "use strict";

  const TOPICS = [
    {
      id: "embedded_c",
      num: 1,
      title: "Embedded C & C++ Fundamentals",
      shortTitle: "Embedded C & C++",
      companies: ["Qualcomm", "Texas Instruments", "Bosch", "NXP"],
      subtitle: "Storage classes, static & inline semantics, and fixed-width stdint.h types.",
      notes: [
        {
          heading: "Storage Classes (auto, static, extern, register)",
          bullets: [
            "<code>static</code> inside a function preserves value across calls (stored in <code>.data</code> or <code>.bss</code>, not stack).",
            "<code>static</code> at file scope restricts linkage to that translation unit (internal linkage), preventing symbol collisions.",
            "<code>extern</code> declares a variable/function defined in another <code>.c</code> file without allocating storage.",
            "<code>register</code> is a hint to keep a variable in a CPU register; you cannot take its address with <code>&amp;</code>."
          ]
        },
        {
          heading: "inline Functions vs #define Macros",
          bullets: [
            "<code>static inline</code> gives type checking, single-evaluation of arguments, and debugger visibility.",
            "<code>#define MAX(a,b)</code> can double-evaluate side effects like <code>MAX(x++, y++)</code> and has no type safety.",
            "In C99/C11, bare <code>inline</code> without <code>static</code> or an <code>extern inline</code> definition can cause linker errors."
          ]
        },
        {
          heading: "Fixed-Width Types (stdint.h) & Promotion",
          bullets: [
            "Always use <code>uint8_t</code>, <code>int16_t</code>, <code>uint32_t</code> for hardware/protocol code; <code>int</code> varies (16-bit vs 32-bit).",
            "Integer promotion: operations on <code>uint8_t</code> promote to <code>int</code> before executing; cast back explicitly when shifting.",
            "Avoid mixing signed and unsigned operands—signed values implicitly convert to unsigned, breaking comparisons."
          ]
        }
      ],
      codeExamples: [
        {
          title: "static Linkage, State Persistence & Safe Inline",
          code: `#include <stdint.h>

// Internal linkage: invisible to other .c files
static uint32_t s_tick_count = 0;

// Type-safe, single-evaluation alternative to #define CLAMP
static inline uint16_t clamp_u16(uint16_t val, uint16_t min, uint16_t max) {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

uint32_t next_sequence_id(void) {
  static uint32_t seq = 0; // Initialized once in .bss, persists across calls
  s_tick_count++;
  return ++seq;
}`
        }
      ],
      qa: [
        {
          q: "What are the three distinct uses of the static keyword in C?",
          tag: "Frequently Asked",
          a: "1) <b>Local variable</b>: extends lifetime to the entire program run while keeping block scope. 2) <b>Global variable</b>: restricts visibility to the current translation unit (internal linkage). 3) <b>Function</b>: restricts function linkage to the current file, enabling encapsulation and better compiler optimization.",
          tip: "Mention memory sections (.data for non-zero init, .bss for zero-init) to stand out."
        },
        {
          q: "Why prefer static inline over a #define macro in firmware?",
          tag: "Frequently Asked",
          a: "Macros perform blind text substitution before compilation, causing double-evaluation bugs (e.g., <code>SQUARE(i++)</code>) and operator-precedence traps. A <code>static inline</code> function enforces parameter types, evaluates arguments once, and still lets the compiler inline the call.",
          tip: "Also note that macros are still needed for token-pasting (<code>##</code>), stringification (<code>#</code>), and compile-time array sizing."
        },
        {
          q: "What happens when you compare a signed int (-1) with an unsigned int (1U)?",
          tag: "Trap Question",
          a: "Due to C's usual arithmetic conversions, the signed <code>-1</code> is implicitly converted to <code>unsigned int</code> (<code>0xFFFFFFFF</code> on 32-bit). Thus <code>-1 &lt; 1U</code> evaluates to <b>false (0)</b>!",
          tip: "Enable <code>-Wsign-compare</code> and <code>-Wall -Wextra</code> in embedded builds."
        },
        {
          q: "Where are uninitialized static and global variables stored, and what is their initial value?",
          tag: "Core Concept",
          a: "Objects with static storage duration and no explicit initializer are zero-initialized before program startup. Embedded toolchains commonly place them in a <code>.bss</code> section and startup code clears that section, but section layout is toolchain-specific. An uninitialized automatic local variable has an indeterminate value; do not read it before assigning a value.",
          tip: "Separate the C language guarantee (zero initialization) from the common linker/startup implementation (.bss)."
        }
      ],
      quiz: [
        {
          type: "Code Output",
          prompt: "What does this function return on its 1st, 2nd, and 3rd calls?",
          code: `uint8_t counter(void) {
  static uint8_t c = 5;
  return c++;
}`,
          options: ["5, 5, 5", "5, 6, 7", "6, 7, 8", "Undefined (garbage)"],
          answer: 1,
          explanation: "<code>static uint8_t c = 5</code> has static storage duration and retains its value between calls. Toolchains commonly store initialized static data in <code>.data</code>. Post-increment returns 5, then 6, then 7."
        },
        {
          type: "Spot the Bug",
          prompt: "What is the critical bug in this macro when called as <code>uint32_t r = SQUARE(x++);</code>?",
          code: `#define SQUARE(n) (n * n)
uint32_t x = 3;
uint32_t r = SQUARE(x++);`,
          options: [
            "Missing semicolon at end of #define",
            "x++ is evaluated twice (3 * 4 = 12) and lacks parentheses around n",
            "uint32_t cannot be used with macros",
            "Macros cannot return values"
          ],
          answer: 1,
          explanation: "<code>SQUARE(x++)</code> expands to <code>(x++ * x++)</code>, evaluating <code>x++</code> twice (undefined behavior in C) and missing inner parentheses <code>((n) * (n))</code>."
        },
        {
          type: "MCQ",
          prompt: "Which statement about <code>extern uint32_t g_err_count;</code> in a header file is true?",
          options: [
            "It allocates 4 bytes in .bss in every .c file that includes the header",
            "It declares the symbol without allocating storage; one .c file must define it",
            "It forces the variable into Flash memory",
            "It makes the variable private to a single .c file"
          ],
          answer: 1,
          explanation: "<code>extern</code> is a declaration (no storage allocated). Exactly one translation unit must provide the definition <code>uint32_t g_err_count = 0;</code>."
        },
        {
          type: "Code Output",
          prompt: "On a 32-bit MCU, what does <code>res</code> evaluate to?",
          code: `int32_t a = -1;
uint32_t b = 10;
uint8_t res = (a > b) ? 1 : 0;`,
          options: ["0", "1", "Compiler error", "Undefined behavior"],
          answer: 1,
          explanation: "<code>a</code> (-1) is promoted to <code>uint32_t</code> (<code>0xFFFFFFFF</code>), which is greater than <code>10</code>, so <code>res</code> is <code>1</code>."
        }
      ]
    },
    {
      id: "pointers",
      num: 2,
      title: "Pointers & Memory Management",
      shortTitle: "Pointers & Memory",
      companies: ["Apple", "NVIDIA", "Broadcom", "Rivian"],
      subtitle: "Pointer arithmetic, function pointers, dangling pointers, and stack vs heap.",
      notes: [
        {
          heading: "Pointer Arithmetic & Array Decay",
          bullets: [
            "Adding <code>1</code> to <code>T *p</code> advances the address by <code>sizeof(T)</code> bytes, not 1 byte.",
            "<code>sizeof(arr)</code> gives total array bytes; once passed to a function, <code>arr</code> decays to a pointer and <code>sizeof</code> returns pointer size (4 bytes on 32-bit).",
            "<code>uint32_t *p = (uint32_t *)((uint8_t *)buf + 4)</code>: cast to <code>uint8_t *</code> for byte-level offsets."
          ]
        },
        {
          heading: "Function Pointers & Callback Tables",
          bullets: [
            "Syntax: <code>typedef void (*irq_cb_t)(uint8_t ch);</code> defines a clean callback type.",
            "Widely used for HAL event callbacks, state machine dispatch tables, and command parsers.",
            "Always check for <code>NULL</code> before invoking a callback pointer: <code>if (cb) cb(arg);</code>."
          ]
        },
        {
          heading: "Dangling Pointers & Stack vs Heap",
          bullets: [
            "Returning the address of a local stack variable creates a dangling pointer—its frame is invalid after return.",
            "<b>Stack</b>: fast, deterministic, grows downward; overflow corrupts adjacent RAM or triggers HardFault.",
            "<b>Heap</b> (<code>malloc</code>/<code>free</code>): non-deterministic latency, fragmentation risk; generally avoided in safety-critical firmware."
          ]
        }
      ],
      codeExamples: [
        {
          title: "Function Pointer Dispatch Table & Safe Callback",
          code: `#include <stdint.h>
#include <stddef.h>

typedef void (*cmd_handler_t)(uint8_t payload);

static void handle_ping(uint8_t p)  { (void)p; /* send ACK */ }
static void handle_reset(uint8_t p) { (void)p; /* NVIC_SystemReset */ }

static const cmd_handler_t cmd_table[] = {
  handle_ping,
  handle_reset
};

void dispatch_cmd(uint8_t opcode, uint8_t payload) {
  if (opcode < (sizeof(cmd_table) / sizeof(cmd_table[0])) && cmd_table[opcode] != NULL) {
    cmd_table[opcode](payload);
  }
}`
        }
      ],
      qa: [
        {
          q: "What is the difference between const int *p, int * const p, and const int * const p?",
          tag: "Frequently Asked",
          a: "Read right-to-left: <code>const int *p</code> = pointer to constant int (data read-only, pointer mutable). <code>int * const p</code> = constant pointer to int (pointer fixed, data mutable—ideal for fixed register addresses). <code>const int * const p</code> = both pointer and data are read-only.",
          tip: "Use the clockwise/right-to-left rule when explaining complex C declarations."
        },
        {
          q: "Why is dynamic memory allocation (malloc/free) discouraged in embedded systems?",
          tag: "Frequently Asked",
          a: "1) <b>Heap fragmentation</b> over long uptimes causes unexpected allocation failures. 2) <b>Non-deterministic execution time</b> breaks real-time deadlines. 3) <b>Memory leaks</b> cannot be recovered without a reboot. 4) Limited RAM makes overhead unacceptable.",
          tip: "Mention static memory pools or RTOS fixed-block pools as the preferred alternative."
        },
        {
          q: "What is a NULL pointer dereference on ARM Cortex-M vs Linux?",
          tag: "Deep Dive",
          a: "On Linux, dereferencing <code>NULL</code> triggers <code>SIGSEGV</code> via the MMU. On bare-metal Cortex-M, address <code>0x00000000</code> is often aliased to Flash (the initial MSP vector!), so reading <code>*NULL</code> may silently return garbage instead of crashing, while writing to Flash triggers a BusFault/HardFault.",
          tip: "Mention configuring the MPU (Memory Protection Unit) to trap NULL-region accesses."
        },
        {
          q: "How do you detect stack overflow in an embedded system?",
          tag: "Practical",
          a: "1) Paint the stack region with a canary pattern (e.g., <code>0xA5A5A5A5</code>) at startup and inspect the high-water mark. 2) Use hardware MPU guard regions at the stack bottom. 3) Enable RTOS stack-overflow hooks (<code>configCHECK_FOR_STACK_OVERFLOW</code> in FreeRTOS).",
          tip: "Interviewers love hearing about stack painting / high-water mark checks."
        }
      ],
      quiz: [
        {
          type: "Code Output",
          prompt: "Given <code>uint32_t arr[4] = {10, 20, 30, 40};</code> at address <code>0x20001000</code>, what is <code>(uintptr_t)(arr + 2)</code>?",
          code: `uint32_t arr[4] = {10, 20, 30, 40};
uint32_t *p = arr + 2;`,
          options: ["0x20001002", "0x20001004", "0x20001008", "0x20001010"],
          answer: 2,
          explanation: "Pointer arithmetic scales by <code>sizeof(uint32_t)</code> (4 bytes). <code>arr + 2</code> advances by <code>2 * 4 = 8</code> bytes: <code>0x20001008</code>."
        },
        {
          type: "Spot the Bug",
          prompt: "What is wrong with <code>get_sensor_packet()</code>?",
          code: `uint8_t *get_sensor_packet(void) {
  uint8_t buf[16] = {0xAA, 0x55};
  return buf;
}`,
          options: [
            "Array size 16 is too small",
            "Returns pointer to stack-allocated array (dangling pointer)",
            "Hex literals cannot initialize uint8_t",
            "Missing void* cast"
          ],
          answer: 1,
          explanation: "<code>buf</code> is allocated on the stack and destroyed when the function returns. Returning its address produces a dangling pointer."
        },
        {
          type: "MCQ",
          prompt: "Which declaration represents an array of 4 function pointers taking <code>void</code> and returning <code>int</code>?",
          options: [
            "int (*fn[4])(void);",
            "int *fn[4](void);",
            "int (*fn)(void)[4];",
            "void (*fn[4])(int);"
          ],
          answer: 0,
          explanation: "<code>fn[4]</code> binds first (array of 4), <code>*</code> makes each element a pointer, and <code>(void)</code> returning <code>int</code> completes the function signature."
        },
        {
          type: "Code Output",
          prompt: "On a 32-bit ARM Cortex-M MCU, what does <code>foo(data)</code> return?",
          code: `size_t foo(uint8_t buf[10]) {
  return sizeof(buf);
}
uint8_t data[10];`,
          options: ["10", "1", "4", "8"],
          answer: 2,
          explanation: "Array parameters decay to pointers in C. Inside <code>foo</code>, <code>buf</code> is a <code>uint8_t *</code>, so <code>sizeof(buf)</code> is 4 bytes on a 32-bit MCU."
        }
      ]
    },
    {
      id: "bitwise",
      num: 3,
      title: "Bitwise Operations & Register Manipulation",
      shortTitle: "Bitwise & Registers",
      companies: ["Qualcomm", "Intel", "MediaTek", "Garmin"],
      subtitle: "Set/Clear/Toggle/Check bit macros, multi-bit masks, and endianness.",
      notes: [
        {
          heading: "Single-Bit Manipulation Idioms",
          bullets: [
            "<b>Set bit n</b>: <code>reg |= (1U &lt;&lt; n);</code>",
            "<b>Clear bit n</b>: <code>reg &amp;= ~(1U &lt;&lt; n);</code>",
            "<b>Toggle bit n</b>: <code>reg ^= (1U &lt;&lt; n);</code>",
            "<b>Check bit n</b>: <code>if (reg &amp; (1U &lt;&lt; n))</code> — always use <code>1U</code> to avoid shifting into a signed sign bit!"
          ]
        },
        {
          heading: "Multi-Bit Field Updates",
          bullets: [
            "Never OR a multi-bit field directly without clearing it first: <code>reg = (reg &amp; ~MASK) | ((val &lt;&lt; POS) &amp; MASK);</code>",
            "Example: setting 3-bit prescaler at bits [6:4]: mask is <code>(0x7U &lt;&lt; 4)</code>.",
            "Classic bit tricks: <code>(x &amp; (x - 1)) == 0</code> checks power of 2 (for <code>x &gt; 0</code>); <code>x &amp; (x - 1)</code> clears lowest set bit."
          ]
        },
        {
          heading: "Endianness (Little vs Big Endian)",
          bullets: [
            "<b>Little-endian</b> (ARM Cortex-M, x86, AVR): LSB stored at the lowest memory address.",
            "<b>Big-endian</b> (network byte order, some PowerPC/CAN frames): MSB stored at the lowest address.",
            "Swap 32-bit endianness cleanly with shifts/masks or compiler intrinsic <code>__builtin_bswap32(x)</code>."
          ]
        }
      ],
      codeExamples: [
        {
          title: "Register Macros, Multi-Bit Field & Endian Swap",
          code: `#include <stdint.h>

#define BIT(n)              (1U << (n))
#define SET_BIT(reg, n)     ((reg) |= BIT(n))
#define CLEAR_BIT(reg, n)   ((reg) &= ~BIT(n))
#define TOGGLE_BIT(reg, n)  ((reg) ^= BIT(n))
#define READ_BIT(reg, n)    (((reg) >> (n)) & 1U)

// Update a 3-bit field at bits [6:4] safely
void set_adc_prescaler(volatile uint32_t *ctrl_reg, uint8_t presc) {
  const uint32_t mask = (0x7U << 4);
  uint32_t val = *ctrl_reg;
  val = (val & ~mask) | (((uint32_t)(presc & 0x7U)) << 4);
  *ctrl_reg = val;
}

uint32_t bswap32(uint32_t x) {
  return ((x & 0x000000FFU) << 24) |
         ((x & 0x0000FF00U) <<  8) |
         ((x & 0x00FF0000U) >>  8) |
         ((x & 0xFF000000U) >> 24);
}`
        }
      ],
      qa: [
        {
          q: "Why should you write (1U << 31) instead of (1 << 31)?",
          tag: "Trap Question",
          a: "<code>1</code> is a signed <code>int</code>. Shifting 1 into the sign bit (bit 31 on 32-bit) is <b>undefined behavior</b> in C. Using <code>1U</code> makes it unsigned, which is well-defined across all bit positions 0..31.",
          tip: "Always use <code>1U</code> or <code>1UL</code> in register bitmask macros."
        },
        {
          q: "How do you check system endianness at runtime in C?",
          tag: "Frequently Asked",
          a: "Store <code>uint16_t x = 0x0001;</code> and inspect the first byte via <code>*(uint8_t *)&amp;x</code>. If the byte is <code>1</code>, the CPU is little-endian; if <code>0</code>, it is big-endian.",
          tip: "Avoid union type-punning if strict aliasing is a concern; <code>uint8_t *</code> aliasing is explicitly allowed by the C standard."
        },
        {
          q: "How do you count the number of set bits (popcount) in an integer efficiently?",
          tag: "Coding Question",
          a: "Use Brian Kernighan's algorithm: loop <code>while (n) { n &amp;= (n - 1); count++; }</code>. Each iteration clears the lowest set bit, so it runs in O(number of set bits) instead of 32 iterations.",
          tip: "Also mention 4-bit/8-bit lookup tables when constant-time O(1) is needed."
        },
        {
          q: "How do you swap two variables without a temporary variable, and why is it risky?",
          tag: "Classic",
          a: "<code>a ^= b; b ^= a; a ^= b;</code> works for integers, <b>unless</b> <code>a</code> and <code>b</code> alias the same memory address (e.g., <code>swap(&amp;arr[i], &amp;arr[i])</code>), which zeroes the value! In real firmware, use a temp variable—it compiles to faster register moves.",
          tip: "Always mention the self-aliasing edge case!"
        }
      ],
      quiz: [
        {
          type: "Code Output",
          prompt: "What is the value of <code>reg</code> after executing these two lines?",
          code: `uint8_t reg = 0xB4; // 1011 0100
reg &= ~(1U << 5);
reg ^= (1U << 0);`,
          options: ["0x95", "0xB5", "0x94", "0xA5"],
          answer: 0,
          explanation: "<code>0xB4</code> is <code>1011_0100</code>. Clearing bit 5 gives <code>1001_0100</code> (<code>0x94</code>). Toggling bit 0 gives <code>1001_0101</code> (<code>0x95</code>)."
        },
        {
          type: "Spot the Bug",
          prompt: "What is the bug when updating a 2-bit mode field at bits [3:2]?",
          code: `// Set mode (0..3) into bits [3:2] of CTRL
CTRL |= (mode << 2);`,
          options: [
            "Missing volatile keyword",
            "Previous bits [3:2] are not cleared first, so old 1-bits remain set",
            "Left shift by 2 divides by 4",
            "CTRL cannot be OR'd"
          ],
          answer: 1,
          explanation: "If bits [3:2] previously held <code>0b11</code> and you OR in <code>0b01</code>, the result stays <code>0b11</code>. You must clear the field with <code>&amp;= ~(0x3U &lt;&lt; 2)</code> first."
        },
        {
          type: "MCQ",
          prompt: "On a little-endian MCU, <code>uint32_t v = 0x12345678;</code> is stored at <code>0x20000000</code>. What byte is at <code>0x20000001</code>?",
          options: ["0x12", "0x34", "0x56", "0x78"],
          answer: 2,
          explanation: "In little-endian, LSB is at the lowest address: <code>0x78</code> at +0, <code>0x56</code> at +1, <code>0x34</code> at +2, <code>0x12</code> at +3."
        },
        {
          type: "Code Output",
          prompt: "What does <code>(x &amp; (x - 1))</code> evaluate to when <code>x = 0x28</code> (40)?",
          code: `uint8_t x = 0x28; // 0010 1000
uint8_t y = x & (x - 1);`,
          options: ["0x20", "0x27", "0x08", "0x00"],
          answer: 0,
          explanation: "<code>x &amp; (x - 1)</code> clears the lowest set bit. <code>0x28</code> (<code>0010 1000</code>) &amp; <code>0x27</code> (<code>0010 0111</code>) = <code>0010 0000</code> = <code>0x20</code>."
        }
      ]
    },
    {
      id: "volatile_const",
      num: 4,
      title: "volatile and const Keywords",
      shortTitle: "volatile & const",
      companies: ["ARM", "Apple", "Qualcomm", "STMicroelectronics"],
      subtitle: "const volatile hardware status registers and compiler optimization traps.",
      notes: [
        {
          heading: "What volatile Actually Does",
          bullets: [
            "Tells the compiler: <b>do not optimize away, cache in a CPU register, or reorder</b> reads/writes to this object.",
            "Required for: (1) Memory-mapped hardware registers, (2) Globals modified inside an ISR, (3) Globals shared across threads (though atomics/mutexes are also needed).",
            "<b>Crucial caveat</b>: <code>volatile</code> does <b>NOT</b> make read-modify-write operations atomic, nor does it insert CPU memory barriers (<code>__DMB()</code>)."
          ]
        },
        {
          heading: "Compiler Optimization Traps",
          bullets: [
            "Without <code>volatile</code>, <code>while (flag == 0) {}</code> at <code>-O2</code> is hoisted into <code>if (flag == 0) while(1);</code>—hanging forever even after an ISR sets <code>flag = 1</code>.",
            "Empty delay loops <code>for (int i=0; i&lt;1000; i++);</code> are completely deleted at <code>-O2</code> unless using hardware timers or <code>__NOP()</code>."
          ]
        },
        {
          heading: "Can a Variable Be Both const and volatile?",
          bullets: [
            "<b>Yes!</b> <code>const volatile uint32_t * const UART_SR</code> means: <i>software cannot write to it</i> (<code>const</code>), but <i>hardware can change it asynchronously</i> (<code>volatile</code>).",
            "Canonical use case: read-only hardware status registers, ADC data registers, or read-only timers."
          ]
        }
      ],
      codeExamples: [
        {
          title: "const volatile Status Register & ISR Flag",
          code: `#include <stdint.h>
#include <stdbool.h>

// Read-only hardware status register: software can't write, hardware updates it
#define UART0_SR  (*(const volatile uint32_t *)0x4000C018U)
#define UART_RXNE (1U << 5)

// Shared with ISR: must be volatile so -O2 doesn't cache it in a register
static volatile bool g_rx_ready = false;

void wait_for_uart_byte(void) {
  while ((UART0_SR & UART_RXNE) == 0U) {
    // Compiler re-reads 0x4000C018 on every iteration
  }
}`
        }
      ],
      qa: [
        {
          q: "Can a pointer or variable be both const and volatile? Give an example.",
          tag: "Frequently Asked",
          a: "Yes. <code>const</code> prevents your C code from modifying the value, while <code>volatile</code> prevents the compiler from caching it because an external entity (hardware peripheral or another core) can modify it. Example: a read-only GPIO input register or UART status register.",
          tip: "State clearly: 'const means read-only by software; volatile means can change outside normal program flow.'"
        },
        {
          q: "Does volatile guarantee thread safety or atomic increments like g_cnt++?",
          tag: "Trap Question",
          a: "<b>No!</b> <code>g_cnt++</code> is a 3-step Load-Modify-Store sequence. If an ISR or another thread preempts between the Load and Store, an update is lost. Use <code>__disable_irq()</code>/critical sections, C11 <code>_Atomic</code>, or an RTOS mutex.",
          tip: "This is one of the most common embedded interview traps."
        },
        {
          q: "What happens if you pass a volatile variable to a function taking a non-volatile pointer?",
          tag: "Deep Dive",
          a: "The compiler emits a warning (<code>discards 'volatile' qualifier</code>) and inside that function, accesses through the non-volatile pointer may be cached or optimized away, causing subtle bugs.",
          tip: "Keep <code>volatile</code> consistent across API boundaries."
        },
        {
          q: "Why shouldn't you make every variable volatile 'just to be safe'?",
          tag: "Core Concept",
          a: "It disables register caching and dead-store elimination, bloating code size and drastically hurting performance because every single read/write hits RAM.",
          tip: "Only mark variables <code>volatile</code> at true hardware/ISR boundaries."
        }
      ],
      quiz: [
        {
          type: "MCQ",
          prompt: "What does <code>const volatile uint32_t *reg</code> mean?",
          options: [
            "A syntax error; const and volatile are mutually exclusive",
            "Software cannot write *reg, and the compiler must not cache *reg reads",
            "The pointer address is fixed in ROM",
            "The variable is thread-safe without mutexes"
          ],
          answer: 1,
          explanation: "<code>const</code> forbids software writes to <code>*reg</code>, while <code>volatile</code> forces a fresh memory read each time because hardware can update it."
        },
        {
          type: "Spot the Bug",
          prompt: "Why does this code hang in Release (-O2) builds even though the Timer ISR fires every 1 ms?",
          code: `bool g_tick = false;
void TIM2_IRQHandler(void) { g_tick = true; }

int main(void) {
  while (!g_tick) { /* wait */ }
  do_work();
}`,
          options: [
            "TIM2_IRQHandler must return bool",
            "g_tick is missing volatile, so -O2 hoists the read out of the while loop",
            "bool cannot be used in main()",
            "while(!g_tick) needs a semicolon"
          ],
          answer: 1,
          explanation: "Without <code>volatile</code>, the optimizer sees <code>g_tick</code> is never modified inside <code>main()</code>, caches it in a register, and turns <code>while (!g_tick)</code> into an infinite loop."
        },
        {
          type: "MCQ",
          prompt: "If <code>volatile uint32_t count = 0;</code> is incremented in both <code>main()</code> and an ISR via <code>count++</code>, is it safe?",
          options: [
            "Yes, volatile makes ++ atomic",
            "Yes, on 32-bit ARM Cortex-M",
            "No, count++ is Load-Modify-Store and can lose updates if interrupted mid-operation",
            "Only if count is also static"
          ],
          answer: 2,
          explanation: "<code>volatile</code> prevents caching, NOT preemption between the LDR, ADD, and STR instructions. A critical section or atomic operation is still required."
        },
        {
          type: "Code Output",
          prompt: "At <code>-O2</code>, how many memory reads of <code>*p</code> will the compiler typically emit?",
          code: `volatile uint32_t *p = (volatile uint32_t *)0x40000000;
uint32_t a = *p;
uint32_t b = *p;`,
          options: ["0 reads", "1 read (cached in register)", "2 distinct reads", "Undefined"],
          answer: 2,
          explanation: "Because <code>p</code> points to <code>volatile</code>, the compiler must emit two separate load instructions—one for <code>a</code> and one for <code>b</code>."
        }
      ]
    },
    {
      id: "isr",
      num: 5,
      title: "Interrupts & ISR Concepts",
      shortTitle: "Interrupts & ISRs",
      companies: ["Tesla", "Bosch", "STMicroelectronics", "TI"],
      subtitle: "Latency, reentrancy, forbidden ISR calls, and deferred processing.",
      notes: [
        {
          heading: "Interrupt Latency & Execution",
          bullets: [
            "<b>Interrupt latency</b> = time from hardware IRQ assertion to the first instruction of the ISR (depends on clock speed, pipeline flush, and whether higher-priority IRQs or critical sections are active).",
            "ARM Cortex-M hardware automatically stacks 8 registers (<code>R0-R3, R12, LR, PC, xPSR</code>) and supports <b>tail-chaining</b> (back-to-back ISRs without unstacking).",
            "Keep ISRs <b>short and deterministic</b>; clear the peripheral interrupt flag early to avoid spurious re-entry."
          ]
        },
        {
          heading: "Why No printf, malloc, or delay() in an ISR?",
          bullets: [
            "<code>printf()</code> is slow, non-reentrant, and may block waiting on a UART TX buffer or mutex.",
            "<code>malloc()</code>/<code>free()</code> use internal heap locks (not reentrant) and have unbounded execution time.",
            "<code>delay()</code> (busy-wait or RTOS sleep) stalls the system; if it relies on SysTick at lower priority, it deadlocks forever!"
          ]
        },
        {
          heading: "Reentrancy & Deferred Processing",
          bullets: [
            "A <b>reentrant</b> function uses only local variables (stack) or caller-supplied data—never unprotected globals/statics.",
            "<b>Top-half / Bottom-half pattern</b>: ISR (top half) captures data into a ring buffer and sets a <code>volatile</code> flag or sends an RTOS semaphore/notification; main loop or worker task (bottom half) processes it."
          ]
        }
      ],
      codeExamples: [
        {
          title: "Deferred ISR Processing (Top-Half / Bottom-Half)",
          code: `#include <stdint.h>
#include <stdbool.h>

static volatile bool g_uart_line_ready = false;
static volatile uint8_t g_rx_byte = 0;

void USART1_IRQHandler(void) {
  if (USART1_SR & USART_SR_RXNE) {
    g_rx_byte = (uint8_t)(USART1_DR & 0xFFU); // Reading DR clears RXNE
    g_uart_line_ready = true;                 // Defer heavy parsing to main
  }
}

void app_poll(void) {
  if (g_uart_line_ready) {
    g_uart_line_ready = false;
    process_byte(g_rx_byte); // Safe to run slower logic here
  }
}`
        }
      ],
      qa: [
        {
          q: "What makes a function reentrant vs thread-safe?",
          tag: "Frequently Asked",
          a: "A <b>reentrant</b> function can be interrupted mid-execution and safely called again before the first call finishes (uses no static/global state). A <b>thread-safe</b> function protects shared state with locks/mutexes—but if an ISR interrupts a thread holding that lock and calls the same function, it deadlocks! Thus ISRs require <i>reentrant</i> (or lock-free) functions.",
          tip: "Key distinction: reentrant implies safe against self-interruption; mutex-based thread-safe is NOT ISR-safe."
        },
        {
          q: "What happens if you forget to clear the peripheral interrupt flag inside an ISR?",
          tag: "Frequently Asked",
          a: "As soon as the ISR returns, the NVIC sees the IRQ line is still asserted and immediately re-enters the ISR in an infinite loop, starving <code>main()</code> and all lower-priority tasks.",
          tip: "Mention that some flags clear on register read (e.g., reading UART DR), while others require writing 1 (W1C)."
        },
        {
          q: "How do you handle a button press interrupt with mechanical bounce?",
          tag: "Practical",
          a: "Do NOT call <code>delay_ms(20)</code> in the EXTI ISR. Instead, record a timestamp (<code>millis()</code>) or disable the EXTI interrupt in the ISR and start a 20 ms software/hardware timer to sample the pin state and re-enable EXTI.",
          tip: "Shows practical firmware maturity."
        },
        {
          q: "What is priority inversion in interrupts, and how does NVIC nesting work?",
          tag: "Deep Dive",
          a: "On Cortex-M, lower numerical priority values mean <b>higher</b> urgency (priority 0 beats priority 3). A higher-priority ISR can preempt a lower-priority ISR (nesting), provided BASEPRI/PRIMASK isn't masking it.",
          tip: "Remember: in FreeRTOS on Cortex-M, ISRs calling <code>...FromISR()</code> must have priority numerically >= <code>configMAX_SYSCALL_INTERRUPT_PRIORITY</code>."
        }
      ],
      quiz: [
        {
          type: "MCQ",
          prompt: "Why is calling <code>malloc()</code> inside an ISR dangerous?",
          options: [
            "malloc() only allocates Flash memory",
            "malloc() is non-reentrant and may corrupt heap metadata or deadlock on a heap lock",
            "ISRs have no stack",
            "malloc() automatically disables all interrupts"
          ],
          answer: 1,
          explanation: "If <code>main()</code> is inside <code>malloc()</code> when an ISR fires and also calls <code>malloc()</code>, heap pointers corrupt or the ISR deadlocks waiting on the heap mutex."
        },
        {
          type: "Spot the Bug",
          prompt: "What happens when <code>EXTI0_IRQHandler</code> runs?",
          code: `void EXTI0_IRQHandler(void) {
  HAL_Delay(50); // Wait for button debounce (uses SysTick)
  toggle_led();
  EXTI->PR = (1U << 0);
}`,
          options: [
            "HAL_Delay(50) deadlocks if SysTick has equal or lower priority than EXTI0",
            "toggle_led() cannot be called before clearing PR",
            "EXTI->PR must be cleared with &= ~",
            "Nothing, this is best practice"
          ],
          answer: 0,
          explanation: "<code>HAL_Delay()</code> spins waiting for the SysTick ISR to increment a tick counter. If EXTI0 has higher or equal priority to SysTick, SysTick can never preempt it, causing a permanent deadlock."
        },
        {
          type: "MCQ",
          prompt: "Which pattern is best for handling high-rate UART RX bytes in an ISR?",
          options: [
            "Parse JSON directly inside the UART ISR",
            "Push the byte into a lock-free ring buffer and signal a task/flag",
            "Call printf() in the ISR to log each byte",
            "Disable global interrupts for 10 ms"
          ],
          answer: 1,
          explanation: "Pushing to a single-producer/single-consumer ring buffer is O(1) and deterministic; heavy parsing is deferred to the main loop or an RTOS task."
        },
        {
          type: "MCQ",
          prompt: "What is ARM Cortex-M 'tail-chaining'?",
          options: [
            "Chaining two SPI peripherals together",
            "Jumping directly from one finishing ISR to a pending ISR without unstacking/restacking registers",
            "Linking two .o files at the end of a build",
            "A watchdog reset mechanism"
          ],
          answer: 1,
          explanation: "Tail-chaining skips redundant register unstacking and restacking between back-to-back interrupts, cutting latency to ~6 clock cycles."
        }
      ]
    },
    {
      id: "mmio",
      num: 6,
      title: "Memory-Mapped I/O (MMIO)",
      shortTitle: "Memory-Mapped I/O",
      companies: ["ARM", "NXP", "Nordic", "Apple"],
      subtitle: "Peripheral base addresses, *(volatile uint32_t*), and register struct overlays.",
      notes: [
        {
          heading: "Direct Pointer Access",
          bullets: [
            "Peripherals live at fixed physical addresses in the 4 GB address space (e.g., <code>0x40020000</code> on STM32).",
            "Canonical macro: <code>#define GPIOA_ODR (*(volatile uint32_t *)0x40020014U)</code>.",
            "Always cast to <code>volatile uint32_t *</code> (matching the bus width of the register) before dereferencing."
          ]
        },
        {
          heading: "Register Struct Overlays (CMSIS Style)",
          bullets: [
            "Group contiguous registers in a <code>typedef struct</code> with <code>__IO</code> (<code>volatile</code>), <code>__I</code> (<code>const volatile</code>), and explicit <code>RESERVED</code> padding fields.",
            "Map the struct to the peripheral base address: <code>#define GPIOA ((GPIO_TypeDef *)0x40020000U)</code>.",
            "Beware of compiler struct padding—verify offsets with <code>offsetof()</code> or <code>_Static_assert(sizeof(...) == ...)</code>."
          ]
        },
        {
          heading: "Hardware Register Behaviors",
          bullets: [
            "<b>W1C (Write-1-to-Clear)</b>: writing <code>1</code> clears a status flag; writing <code>0</code> leaves it unchanged. Do NOT use <code>|=</code> on W1C registers (it clears other flags!).",
            "<b>BSRR (Bit Set/Reset Register)</b>: atomic single-write GPIO set/clear without read-modify-write races."
          ]
        }
      ],
      codeExamples: [
        {
          title: "CMSIS-Style Register Struct Overlay",
          code: `#include <stdint.h>

#define __IO volatile
#define __I  const volatile

typedef struct {
  __IO uint32_t MODER;   // Offset 0x00
  __IO uint32_t OTYPER;  // Offset 0x04
  __IO uint32_t OSPEEDR; // Offset 0x08
  __IO uint32_t PUPDR;   // Offset 0x0C
  __I  uint32_t IDR;     // Offset 0x10 (Read-only input)
  __IO uint32_t ODR;     // Offset 0x14
  __IO uint32_t BSRR;    // Offset 0x18 (Atomic set/reset)
} GPIO_TypeDef;

#define GPIOA_BASE 0x40020000U
#define GPIOA      ((GPIO_TypeDef *)GPIOA_BASE)

void led_on(void) {
  GPIOA->BSRR = (1U << 5); // Atomic set PA5 without RMW race
}`
        }
      ],
      qa: [
        {
          q: "Why should you use GPIOA->BSRR = (1U << 5) instead of GPIOA->ODR |= (1U << 5)?",
          tag: "Frequently Asked",
          a: "<code>ODR |= ...</code> is a 3-step Read-Modify-Write. If an ISR modifies another pin on <code>GPIOA</code> between the read and write, that ISR's change is overwritten. Writing to <code>BSRR</code> is a single atomic bus write that only affects the specified bit.",
          tip: "Mentioning atomic set/clear registers (BSRR) shows real STM32/ARM experience."
        },
        {
          q: "Why is doing REG |= FLAG dangerous on a Write-1-to-Clear (W1C) interrupt status register?",
          tag: "Trap Question",
          a: "<code>REG |= FLAG</code> reads all currently set bits in <code>REG</code> and writes them back! Writing <code>1</code> to those other set bits clears unrelated pending interrupt flags, silently dropping interrupts. Always write <code>REG = FLAG;</code> directly.",
          tip: "Classic driver bug tested by semiconductor companies."
        },
        {
          q: "Why do peripheral structs avoid __attribute__((packed)) when possible?",
          tag: "Deep Dive",
          a: "<code>packed</code> tells the compiler the struct might be unaligned, causing it to split a 32-bit register access into four 8-bit byte accesses! Many MMIO peripherals only support 32-bit word-aligned bus transactions and will BusFault on byte access.",
          tip: "Instead of <code>packed</code>, use explicit <code>uint32_t RESERVED[n]</code> fields."
        },
        {
          q: "What is the difference between Memory-Mapped I/O and Port-Mapped (Isolated) I/O?",
          tag: "Core Concept",
          a: "MMIO (ARM, RISC-V) maps peripherals into the normal memory address space and uses standard load/store instructions. Port-mapped I/O (x86 <code>in</code>/<code>out</code>) uses a separate I/O address space and dedicated CPU instructions.",
          tip: "Keep it crisp and mention ARM uses MMIO."
        }
      ],
      quiz: [
        {
          type: "MCQ",
          prompt: "Which macro correctly defines a 32-bit read/write MMIO register at address <code>0x40010004</code>?",
          options: [
            "#define REG ((uint32_t)0x40010004)",
            "#define REG (*(volatile uint32_t *)0x40010004U)",
            "#define REG (*0x40010004U)",
            "#define REG (volatile uint32_t)0x40010004U"
          ],
          answer: 1,
          explanation: "Cast the integer address to <code>volatile uint32_t *</code>, then dereference with <code>*</code> so <code>REG = 1;</code> and <code>val = REG;</code> work directly."
        },
        {
          type: "Spot the Bug",
          prompt: "<code>SR</code> is a Write-1-to-Clear (W1C) status register. What is the bug in this ISR?",
          code: `void DMA_IRQHandler(void) {
  if (DMA1->SR & TCIF_FLAG) {
    DMA1->SR |= TCIF_FLAG; // Clear Transfer Complete flag
    on_dma_done();
  }
}`,
          options: [
            "Using |= reads other pending 1-bits and writes 1 back, clearing unrelated flags!",
            "TCIF_FLAG must be shifted right",
            "DMA1->SR should be read-only",
            "on_dma_done() must run before if"
          ],
          answer: 0,
          explanation: "For W1C registers, <code>|=</code> writes <code>1</code> to every bit that happened to be set, accidentally clearing other active flags. Use <code>DMA1->SR = TCIF_FLAG;</code>."
        },
        {
          type: "MCQ",
          prompt: "Why might adding <code>__attribute__((packed))</code> to a 32-bit peripheral register struct break hardware?",
          options: [
            "It puts the struct in Flash instead of RAM",
            "The compiler may emit 8-bit byte accesses instead of required 32-bit word accesses",
            "It removes the volatile qualifier",
            "It reverses endianness"
          ],
          answer: 1,
          explanation: "<code>packed</code> forces the compiler to assume unaligned fields and generate byte-by-byte reads/writes, which many peripheral buses reject with a BusFault."
        },
        {
          type: "Code Output",
          prompt: "Assuming 32-bit pointers and no padding, what is the address of <code>GPIOA->ODR</code> if <code>GPIOA</code> is at <code>0x40020000</code> and <code>ODR</code> is the 6th <code>uint32_t</code> field?",
          code: `// Fields 0..4 are uint32_t; field 5 is ODR`,
          options: ["0x40020005", "0x40020010", "0x40020014", "0x40020018"],
          answer: 2,
          explanation: "Index 5 * 4 bytes = 20 bytes = <code>0x14</code>, so <code>0x40020000 + 0x14 = 0x40020014</code>."
        }
      ]
    },
    {
      id: "protocols_diff",
      num: 7,
      title: "UART vs SPI vs I2C Differences",
      shortTitle: "UART vs SPI vs I2C",
      companies: ["Qualcomm", "Apple", "Garmin", "Bosch"],
      subtitle: "Full comparison table, clock stretching, multi-master, and open-drain pull-ups.",
      notes: [
        {
          heading: "UART (Universal Asynchronous Receiver-Transmitter)",
          bullets: [
            "Asynchronous (no clock line): both sides must agree on baud rate (within ~2–3% tolerance), data bits, parity, and stop bits.",
            "Point-to-point only (unless using RS-485 transceiver). Full-duplex via separate TX/RX lines.",
            "Low overhead for debug logs & GPS/Bluetooth modules, but slower than SPI."
          ]
        },
        {
          heading: "SPI (Serial Peripheral Interface)",
          bullets: [
            "Synchronous, full-duplex, push-pull drivers (high speed: 10–80+ MHz) using 4 wires: MOSI, MISO, SCLK, CS/SS.",
            "No hardware ACK or addressing—each slave needs its own CS pin (or daisy-chain).",
            "4 modes defined by <b>CPOL</b> (clock idle polarity) and <b>CPHA</b> (sample on 1st vs 2nd edge)."
          ]
        },
        {
          heading: "I2C (Inter-Integrated Circuit)",
          bullets: [
            "2-wire synchronous half-duplex bus (SDA, SCL) using <b>open-drain</b> drivers + external pull-up resistors.",
            "Supports multi-master arbitration (wired-AND: 0 wins over 1) and 7-bit/10-bit addressing + hardware ACK/NACK.",
            "<b>Clock stretching</b>: a slow slave can hold SCL LOW to pause the master until ready."
          ]
        }
      ],
      table: {
        headers: ["Feature", "UART", "SPI", "I2C"],
        rows: [
          ["Wires", "2 (TX, RX) + GND", "4 (MOSI, MISO, SCLK, CS)", "2 (SDA, SCL) + GND"],
          ["Sync / Async", "Asynchronous", "Synchronous", "Synchronous"],
          ["Duplex", "Full-duplex", "Full-duplex", "Half-duplex"],
          ["Max Speed", "~115.2 kbps – 5 Mbps", "10 – 80+ MHz", "100k / 400k / 1M / 3.4MHz"],
          ["Drivers", "Push-pull", "Push-pull", "Open-drain (needs pull-ups)"],
          ["Multi-slave", "No (point-to-point)", "1 CS pin per slave", "Up to 127 (7-bit addr)"],
          ["ACK / Flow", "None (optional RTS/CTS)", "None", "Hardware ACK/NACK bit"],
          ["Multi-master", "No", "No (single master)", "Yes (bus arbitration)"]
        ]
      },
      codeExamples: [
        {
          title: "I2C Open-Drain Bit-Bang Concept & SPI Mode Config",
          code: `// I2C open-drain rule: NEVER drive HIGH actively; release to input/Hi-Z!
static inline void i2c_scl_release(void) { gpio_set_input_pullup(SCL_PIN); }
static inline void i2c_scl_low(void)     { gpio_drive_low(SCL_PIN); }

// Clock stretching check: wait until slave releases SCL
void i2c_wait_scl_high(void) {
  i2c_scl_release();
  while (gpio_read(SCL_PIN) == 0) {
    // Slave is holding SCL low to stretch the clock
  }
}`
        }
      ],
      qa: [
        {
          q: "Why does I2C require open-drain outputs with pull-up resistors instead of push-pull?",
          tag: "Frequently Asked",
          a: "Because multiple devices (masters and slaves) share SDA and SCL. With push-pull, if one device drives HIGH and another drives LOW, it creates a direct VCC-to-GND short! Open-drain only pulls LOW and releases (Hi-Z) for HIGH, enabling safe wired-AND arbitration, ACK bits, and clock stretching.",
          tip: "Always mention preventing bus contention / short circuits + enabling clock stretching."
        },
        {
          q: "What is I2C clock stretching?",
          tag: "Frequently Asked",
          a: "When a slave (like an EEPROM or sensor) needs more time to process a byte before the next clock, it holds the SCL line LOW after an ACK/byte. The master must monitor SCL and wait until it actually rises HIGH before continuing.",
          tip: "Note that some bit-banged or cheap I2C masters forget to check SCL and fail with clock-stretching slaves."
        },
        {
          q: "How does I2C multi-master arbitration work without corrupting data?",
          tag: "Deep Dive",
          a: "Both masters transmit while monitoring SDA. Because of open-drain wired-AND, if Master A releases SDA (1) while Master B pulls SDA LOW (0), Master A reads back 0 instead of 1, realizes it lost arbitration, and immediately backs off—while Master B's frame continues uncorrupted!",
          tip: "Called non-destructive bitwise arbitration."
        },
        {
          q: "What are SPI CPOL and CPHA?",
          tag: "Core Concept",
          a: "<b>CPOL</b> sets the idle clock state (0 = idle LOW, 1 = idle HIGH). <b>CPHA</b> selects which clock edge samples data (0 = 1st/leading edge, 1 = 2nd/trailing edge). Mismatched CPOL/CPHA between master and slave causes 1-bit shifted or garbled reads.",
          tip: "Mode 0 (CPOL=0, CPHA=0) and Mode 3 (CPOL=1, CPHA=1) are most common."
        }
      ],
      quiz: [
        {
          type: "MCQ",
          prompt: "Which protocol uses open-drain drivers and supports hardware ACK/NACK on every byte?",
          options: ["UART", "SPI", "I2C", "RS-232"],
          answer: 2,
          explanation: "I2C uses open-drain SDA/SCL with pull-up resistors and includes a 9th clock cycle for an ACK/NACK bit after every byte."
        },
        {
          type: "MCQ",
          prompt: "During I2C clock stretching, which line is held LOW and by whom?",
          options: [
            "SDA held LOW by Master",
            "SCL held LOW by Slave",
            "SDA held LOW by Slave",
            "SCL held LOW by Master"
          ],
          answer: 1,
          explanation: "A slow I2C slave holds <code>SCL</code> LOW to pause the master until the slave is ready for the next clock pulse."
        },
        {
          type: "Spot the Bug",
          prompt: "You connect an SPI flash chip, but every byte read back is shifted by 1 bit or 0xFF/0x00. What is the most likely cause?",
          options: [
            "Missing 4.7 kOhm pull-ups on MOSI",
            "Wrong baud rate (115200 vs 9600)",
            "CPOL / CPHA SPI mode mismatch between MCU and flash chip",
            "CS pin is active-high instead of push-pull"
          ],
          answer: 2,
          explanation: "SPI is synchronous (no baud rate mismatch), and push-pull (no pull-ups needed). A 1-bit shift is the classic symptom of wrong CPOL/CPHA."
        },
        {
          type: "MCQ",
          prompt: "You need to stream 20 Mbps from an ADC to an MCU over a 5 cm PCB trace. Which bus should you choose?",
          options: ["UART", "I2C Fast Mode", "SPI", "1-Wire"],
          answer: 2,
          explanation: "Push-pull SPI easily reaches 20–50+ MHz, whereas standard/fast I2C tops out at 400 kHz – 1 MHz and UART is far slower."
        }
      ]
    },
    {
      id: "rtos",
      num: 8,
      title: "RTOS Fundamentals",
      shortTitle: "RTOS Fundamentals",
      companies: ["Amazon Lab126", "Tesla", "Apple", "Qualcomm"],
      subtitle: "Tasks vs threads, preemptive scheduling, mutex vs semaphore, priority inversion, deadlock.",
      notes: [
        {
          heading: "Tasks, Context Switch & Scheduling",
          bullets: [
            "In an RTOS (FreeRTOS, Zephyr), all tasks share one address space (like threads in an OS), each with its own <b>Task Control Block (TCB)</b> and <b>private stack</b>.",
            "<b>Preemptive priority scheduling</b>: the highest-priority Ready task always runs; SysTick/pendSV triggers a context switch saving CPU registers to the task's stack.",
            "Tasks should block (<code>vTaskDelay</code>, <code>xQueueReceive</code>) when idle so lower-priority tasks and the Idle task can run."
          ]
        },
        {
          heading: "Mutex vs Binary Semaphore",
          bullets: [
            "<b>Mutex</b>: mutual exclusion with <b>ownership</b> (only the task that took it can give it back) and <b>priority inheritance</b>.",
            "<b>Binary/Counting Semaphore</b>: signaling mechanism with <b>no ownership</b>—an ISR can give a semaphore to wake a task.",
            "Rule of thumb: use a <b>Mutex</b> to protect shared resources; use a <b>Semaphore</b> (or Task Notification) for ISR-to-task signaling."
          ]
        },
        {
          heading: "Priority Inversion & Deadlock",
          bullets: [
            "<b>Priority Inversion</b>: Low-priority task L holds Mutex M; High-priority task H blocks on M; Medium-priority task Med preempts L, starving H!",
            "<b>Fix</b>: Priority Inheritance (temporarily boosts L to H's priority while holding M) or Priority Ceiling.",
            "<b>Deadlock</b>: Task A holds M1 & waits for M2, while Task B holds M2 & waits for M1. Fix: always acquire locks in a fixed global order or use timeouts."
          ]
        }
      ],
      codeExamples: [
        {
          title: "FreeRTOS Mutex Protection & ISR Semaphore Signaling",
          code: `SemaphoreHandle_t g_i2c_mutex;
SemaphoreHandle_t g_dma_done_sem;

void sensor_task(void *arg) {
  for (;;) {
    // Wait for DMA ISR signal (zero CPU usage while blocked)
    if (xSemaphoreTake(g_dma_done_sem, portMAX_DELAY) == pdTRUE) {
      // Lock shared I2C bus with priority-inheriting mutex
      if (xSemaphoreTake(g_i2c_mutex, pdMS_TO_TICKS(50)) == pdTRUE) {
        i2c_read_calibration();
        xSemaphoreGive(g_i2c_mutex);
      }
    }
  }
}

void DMA_IRQHandler(void) {
  BaseType_t woken = pdFALSE;
  xSemaphoreGiveFromISR(g_dma_done_sem, &woken);
  portYIELD_FROM_ISR(woken); // Context switch immediately if higher-prio task woke
}`
        }
      ],
      qa: [
        {
          q: "Explain Priority Inversion and how a Mutex solves it (Mars Pathfinder bug).",
          tag: "Frequently Asked",
          a: "High-priority task H needs a resource held by Low-priority task L. While H waits, Medium-priority task M preempts L, delaying L from releasing the resource—so M effectively delays H! A <b>Mutex with Priority Inheritance</b> temporarily elevates L's priority to H's level until L releases the mutex.",
          tip: "Mentioning why a binary semaphore does NOT solve priority inversion (no ownership) is a huge plus."
        },
        {
          q: "Can you take a Mutex inside an ISR in FreeRTOS?",
          tag: "Trap Question",
          a: "<b>No!</b> An ISR cannot block/wait for a mutex, and a mutex has task ownership for priority inheritance. Use <code>xSemaphoreGiveFromISR()</code> or <code>xTaskNotifyFromISR()</code> for signaling from an ISR.",
          tip: "ISRs can never call blocking APIs."
        },
        {
          q: "What are the 4 Coffman conditions for Deadlock, and how do you prevent it?",
          tag: "Core Concept",
          a: "1) Mutual exclusion, 2) Hold and wait, 3) No preemption, 4) Circular wait. In embedded firmware, break <b>circular wait</b> by enforcing a strict lock acquisition order (always lock A before B) and using non-infinite timeouts.",
          tip: "Keep timeouts finite so watchdogs or error handlers can recover."
        },
        {
          q: "What is the difference between a Task Notification and a Queue/Semaphore in FreeRTOS?",
          tag: "Deep Dive",
          a: "Task Notifications are stored directly inside the target task's TCB (no separate RAM allocation) and are ~45% faster than binary semaphores for 1-to-1 task signaling.",
          tip: "Great optimization detail for resource-constrained MCUs."
        }
      ],
      quiz: [
        {
          type: "MCQ",
          prompt: "Which synchronization primitive supports Priority Inheritance to mitigate Priority Inversion?",
          options: ["Counting Semaphore", "Binary Semaphore", "Mutex", "Event Group"],
          answer: 2,
          explanation: "Only a Mutex tracks ownership (which task locked it), allowing the RTOS to temporarily boost that owner's priority."
        },
        {
          type: "Spot the Bug",
          prompt: "Why can this two-task code deadlock?",
          code: `void taskA(void *p) {
  lock(spi_mutex);
  lock(log_mutex);
  /* work */
  unlock(log_mutex); unlock(spi_mutex);
}
void taskB(void *p) {
  lock(log_mutex);
  lock(spi_mutex);
  /* work */
  unlock(spi_mutex); unlock(log_mutex);
}`,
          options: [
            "Mutexes cannot be nested",
            "Opposite lock ordering creates a circular wait (AB-BA deadlock)",
            "unlock() order is wrong",
            "Missing volatile on mutexes"
          ],
          answer: 1,
          explanation: "If Task A locks <code>spi_mutex</code> and gets preempted by Task B which locks <code>log_mutex</code>, both tasks block forever waiting for each other."
        },
        {
          type: "MCQ",
          prompt: "What is saved in a task's private stack during an RTOS context switch?",
          options: [
            "The entire Flash image",
            "CPU core registers (R0-R12, LR, PC, xPSR)",
            "Only global variables",
            "Only the heap pointer"
          ],
          answer: 1,
          explanation: "A context switch pushes the outgoing task's CPU registers onto its stack, saves its stack pointer in its TCB, and pops the incoming task's registers."
        },
        {
          type: "MCQ",
          prompt: "To wake a processing task from a UART RX ISR, which should you use?",
          options: [
            "xSemaphoreGiveFromISR() or xTaskNotifyFromISR()",
            "xSemaphoreTake() with portMAX_DELAY inside the ISR",
            "vTaskDelay(1) inside the ISR",
            "A mutex locked in the ISR"
          ],
          answer: 0,
          explanation: "ISRs must never block and cannot own mutexes; use <code>FromISR</code> signaling APIs."
        }
      ]
    },
    {
      id: "data_structures",
      num: 9,
      title: "Data Structures in Embedded",
      shortTitle: "Embedded Data Structures",
      companies: ["Garmin", "Fitbit/Google", "Rivian", "Qualcomm"],
      subtitle: "Ring buffers, finite state machines, Flash lookup tables, and static pools.",
      notes: [
        {
          heading: "Ring (Circular) Buffers",
          bullets: [
            "Fixed-size FIFO ideal for UART/SPI/ADC streaming between an ISR (producer) and main loop (consumer).",
            "<b>Lock-free SPSC</b>: if only the ISR writes <code>head</code> and only main writes <code>tail</code>, no mutex is needed!",
            "Power-of-2 sizes (e.g., 64, 256) allow fast masking <code>(idx + 1) &amp; (SIZE - 1)</code> instead of expensive modulo <code>%</code>."
          ]
        },
        {
          heading: "Finite State Machines (FSM)",
          bullets: [
            "<code>switch (state)</code>: simple, readable, great for small protocol parsers or debouncers.",
            "<b>Function-pointer / transition table</b>: scales cleanly for complex states (BLE, motor control) with O(1) dispatch."
          ]
        },
        {
          heading: "Lookup Tables (LUT) & Static Pools",
          bullets: [
            "<code>const</code> LUTs (sine waves, NTC thermistor curves, CRC-8/16 tables) live in <b>Flash</b> (zero RAM cost) and trade ROM space for O(1) CPU speed.",
            "<b>Static memory pools</b> pre-allocate an array of fixed-size blocks with a free-list bitmask—O(1) alloc/free with zero fragmentation."
          ]
        }
      ],
      codeExamples: [
        {
          title: "Lock-Free SPSC Ring Buffer (Power-of-2 Size)",
          code: `#include <stdint.h>
#include <stdbool.h>

#define RB_SIZE 64U // Must be power of 2
#define RB_MASK (RB_SIZE - 1U)

typedef struct {
  uint8_t buf[RB_SIZE];
  volatile uint16_t head; // Written only by Producer (ISR)
  volatile uint16_t tail; // Written only by Consumer (Main)
} ring_buf_t;

bool rb_push(ring_buf_t *rb, uint8_t byte) {
  uint16_t next = (rb->head + 1U) & RB_MASK;
  if (next == rb->tail) return false; // Buffer full (1 slot kept empty)
  rb->buf[rb->head] = byte;
  rb->head = next; // Commit after writing data
  return true;
}

bool rb_pop(ring_buf_t *rb, uint8_t *out) {
  if (rb->tail == rb->head) return false; // Buffer empty
  *out = rb->buf[rb->tail];
  rb->tail = (rb->tail + 1U) & RB_MASK;
  return true;
}`
        }
      ],
      qa: [
        {
          q: "Why does a classic ring buffer distinguish 'full' vs 'empty' by leaving one slot unused (or using a count)?",
          tag: "Frequently Asked",
          a: "If all N slots were used, <code>head == tail</code> would mean both empty and full! Leaving 1 slot empty makes <code>(head + 1) % N == tail</code> mean full and <code>head == tail</code> mean empty, keeping <code>head</code> and <code>tail</code> independent for lock-free SPSC operation.",
          tip: "Also mention the alternative: separate free-running <code>head</code>/<code>tail</code> counters masked only when indexing (lets you use all 2^k slots)."
        },
        {
          q: "How do you ensure a large Lookup Table stays in Flash and doesn't consume precious RAM?",
          tag: "Frequently Asked",
          a: "Declare it <code>static const uint16_t lut[] = { ... };</code>. On ARM Cortex-M, <code>const</code> places it in <code>.rodata</code> (Flash). On Harvard-architecture AVR (Arduino Uno), you must also add <code>PROGMEM</code> and read with <code>pgm_read_word()</code>.",
          tip: "Mentioning Von Neumann/Unified (ARM) vs Harvard (AVR) memory models impresses interviewers."
        },
        {
          q: "When would you choose a table-driven state machine over a switch-case FSM?",
          tag: "Design",
          a: "Switch-case is best for 3–6 states with simple transitions. When states x events exceed ~20 combinations (e.g., USB/BLE/AT-command parsers), a 2D transition table or array of state structs is far easier to maintain and audit.",
          tip: "Highlight readability and O(1) lookup."
        },
        {
          q: "Why replace floating-point sin() or log() with a Lookup Table + linear interpolation?",
          tag: "Performance",
          a: "On MCUs without an FPU (e.g., Cortex-M0/M0+), software <code>sinf()</code> takes hundreds of cycles and pulls in a large math library. A 256-entry <code>const int16_t</code> LUT with linear interpolation runs in ~15 cycles.",
          tip: "Classic fixed-point DSP optimization."
        }
      ],
      quiz: [
        {
          type: "MCQ",
          prompt: "Why are ring buffer sizes often chosen as powers of 2 (e.g., 64, 128, 256)?",
          options: [
            "C arrays must be powers of 2",
            "Modulo % can be replaced with fast bitwise AND: (idx + 1) & (SIZE - 1)",
            "Powers of 2 prevent buffer overflows automatically",
            "DMA only supports 64-byte buffers"
          ],
          answer: 1,
          explanation: "Hardware division/modulo is slow (especially on Cortex-M0 without hardware divide). Bitwise AND executes in a single clock cycle."
        },
        {
          type: "Spot the Bug",
          prompt: "Spot the subtle concurrency bug in <code>rb_push</code> when called from an ISR:",
          code: `bool rb_push(ring_buf_t *rb, uint8_t byte) {
  uint16_t next = (rb->head + 1U) & RB_MASK;
  if (next == rb->tail) return false;
  rb->head = next;
  rb->buf[(next - 1U) & RB_MASK] = byte;
  return true;
}`,
          options: [
            "next == rb->tail checks for empty, not full",
            "head is updated BEFORE writing byte into buf, so consumer may read stale data",
            "RB_MASK should be RB_SIZE",
            "Nothing is wrong"
          ],
          answer: 1,
          explanation: "Data must be written to <code>buf[head]</code> <b>before</b> advancing <code>head</code>, otherwise the consumer sees the new <code>head</code> and reads uninitialized/old data."
        },
        {
          type: "MCQ",
          prompt: "Using the 1-empty-slot ring buffer design with <code>RB_SIZE = 64</code>, how many bytes can it store before reporting full?",
          options: ["64", "63", "65", "32"],
          answer: 1,
          explanation: "One slot is reserved to distinguish full (<code>(head + 1) &amp; 63 == tail</code>) from empty (<code>head == tail</code>), leaving 63 usable slots."
        },
        {
          type: "MCQ",
          prompt: "Where does <code>static const uint8_t crc_lut[256] = { ... };</code> reside on an STM32 (ARM Cortex-M)?",
          options: ["Heap", "Stack", ".bss in RAM", ".rodata in Flash"],
          answer: 3,
          explanation: "<code>const</code> data is placed in <code>.rodata</code> in Flash memory, consuming zero SRAM."
        }
      ]
    },
    {
      id: "debugging",
      num: 10,
      title: "Debugging & Troubleshooting",
      shortTitle: "Debugging & Faults",
      companies: ["Apple", "Tesla", "Rivian", "Nordic"],
      subtitle: "Logic analyzer, oscilloscope, JTAG/SWD, HardFault analysis, and watchdog timers.",
      notes: [
        {
          heading: "Logic Analyzer vs Oscilloscope",
          bullets: [
            "<b>Logic Analyzer</b>: captures 8–16+ digital channels simultaneously, decodes UART/SPI/I2C/CAN frames, long capture depth.",
            "<b>Oscilloscope</b>: measures analog voltage vs time—essential for rise times, ringing, I2C pull-up RC slopes, power-rail ripple, and brownouts."
          ]
        },
        {
          heading: "JTAG / SWD & SWO Trace",
          bullets: [
            "<b>JTAG</b>: 4–5 pins (TCK, TMS, TDI, TDO, nTRST); supports daisy-chaining multiple chips & boundary scan.",
            "<b>SWD (Serial Wire Debug)</b>: ARM's 2-pin alternative (SWDIO, SWCLK) + optional <b>SWO</b> pin for non-blocking <code>ITM_SendChar</code> printf trace."
          ]
        },
        {
          heading: "Cortex-M HardFault & Watchdog Timers",
          bullets: [
            "On HardFault, hardware stacks <code>R0-R3, R12, LR, PC, xPSR</code>. Inspecting stacked <code>PC</code> reveals the exact crashing instruction; <code>CFSR</code>/<code>HFSR</code> show cause (MemManage, BusFault, UsageFault like divide-by-zero or unaligned access).",
            "<b>Watchdog Timer (WDT)</b>: hardware countdown timer that resets the MCU if firmware hangs; kick/pet it only from a healthy main/supervisor check—never blindly inside a timer ISR!"
          ]
        }
      ],
      codeExamples: [
        {
          title: "HardFault Stacked Frame Extraction (Cortex-M)",
          code: `typedef struct {
  uint32_t r0, r1, r2, r3, r12, lr, pc, xpsr;
} exception_frame_t;

void hard_fault_c_handler(exception_frame_t *frame) {
  volatile uint32_t crash_pc  = frame->pc;   // Instruction that faulted
  volatile uint32_t caller_lr = frame->lr;   // Return address
  volatile uint32_t cfsr      = SCB->CFSR;   // Configurable Fault Status
  (void)crash_pc; (void)caller_lr; (void)cfsr;
  while (1) { __BKPT(0); } // Halt debugger here
}`
        }
      ],
      qa: [
        {
          q: "Your I2C sensor fails intermittently at 400 kHz. Would you reach for a Logic Analyzer or an Oscilloscope first?",
          tag: "Practical",
          a: "Start with a <b>Logic Analyzer</b> to check protocol framing/ACK/NACK, then switch to an <b>Oscilloscope</b> to inspect the analog SCL/SDA rise times! Often the pull-up resistor is too large for the bus capacitance, causing rounded RC edges that violate setup/hold times.",
          tip: "Great hardware-software bridge answer."
        },
        {
          q: "Why should you NEVER kick (pet) the Watchdog Timer inside a periodic Timer ISR?",
          tag: "Trap Question",
          a: "If <code>main()</code> or an RTOS task deadlocks in an infinite loop, the Timer ISR will usually keep firing and happily keep kicking the watchdog—defeating the entire purpose of the watchdog! Kick the watchdog only after all critical tasks report healthy.",
          tip: "Mentioning a 'task health bitmask' pattern is a strong bonus."
        },
        {
          q: "How do you debug a Cortex-M HardFault when a debugger wasn't attached at crash time?",
          tag: "Deep Dive",
          a: "Implement a custom <code>HardFault_Handler</code> assembly stub that checks bit 2 of <code>EXC_RETURN</code> (MSP vs PSP), passes the stacked frame to C, and logs <code>PC</code>, <code>LR</code>, <code>CFSR</code>, and <code>BFAR</code> to non-init RAM or Flash before triggering a reset.",
          tip: "Look up the fault address in the <code>.map</code> file or with <code>arm-none-eabi-addr2line</code>."
        },
        {
          q: "What is the difference between SWD and JTAG?",
          tag: "Core Concept",
          a: "JTAG uses 4–5 pins and supports multi-chip daisy-chaining and PCB boundary scan. SWD is ARM-specific, uses only 2 pins (SWDIO + SWCLK), and provides the same Cortex-M debug/breakpoint capabilities.",
          tip: "Also mention SWO for low-overhead ITM printf."
        }
      ],
      quiz: [
        {
          type: "MCQ",
          prompt: "Which tool is required to inspect rounded rising edges and voltage ringing on an I2C SCL line?",
          options: ["Logic Analyzer", "Oscilloscope", "Multimeter", "JTAG Debugger"],
          answer: 1,
          explanation: "A logic analyzer only shows quantized 0/1 logic levels; an oscilloscope shows the true analog waveform, rise time, and ringing."
        },
        {
          type: "MCQ",
          prompt: "In an ARM Cortex-M HardFault frame, which register holds the address of the faulting instruction?",
          options: ["R0", "SP", "PC (Program Counter)", "xPSR"],
          answer: 2,
          explanation: "The stacked <code>PC</code> points to the instruction that triggered the fault (or the next instruction for imprecise bus faults)."
        },
        {
          type: "Spot the Bug",
          prompt: "What is flawed with this Watchdog implementation?",
          code: `void SysTick_Handler(void) {
  g_ms_ticks++;
  IWDG_ReloadCounter(); // Kick watchdog every 1 ms
}`,
          options: [
            "IWDG cannot be kicked every 1 ms",
            "If main() hangs in a deadlock, SysTick still runs and keeps the watchdog from resetting",
            "g_ms_ticks must be float",
            "SysTick_Handler should return int"
          ],
          answer: 1,
          explanation: "Kicking the watchdog in an ISR masks main-loop hangs and RTOS deadlocks. Only kick it from a supervised health-check loop."
        },
        {
          type: "MCQ",
          prompt: "How many debug pins does ARM Serial Wire Debug (SWD) require (excluding GND/VCC/SWO)?",
          options: ["1 pin", "2 pins (SWDIO, SWCLK)", "4 pins", "6 pins"],
          answer: 1,
          explanation: "SWD uses just 2 bidirectional/clock pins: <code>SWDIO</code> and <code>SWCLK</code>."
        }
      ]
    },
    {
      id: "electronics_qa",
      num: 11,
      title: "Basic Electronics Interview Questions",
      shortTitle: "Basic Electronics Q&A",
      companies: ["Apple", "Tesla", "Texas Instruments", "Bosch"],
      subtitle: "Pull-up sizing, decoupling caps, voltage dividers, MOSFET vs BJT, flyback diodes.",
      notes: [
        {
          heading: "Pull-Up Resistors & Decoupling Capacitors",
          bullets: [
            "<b>Pull-up sizing</b>: too large (e.g., 100 k&Omega; on 400 kHz I2C) &rarr; slow RC rise time violates timing; too small (e.g., 330 &Omega;) &rarr; excessive sink current (<code>VCC / R</code>) wastes power and exceeds pin <code>I_OL</code>. Typical I2C: <b>2.2 k&Omega; – 4.7 k&Omega;</b>.",
            "<b>Decoupling caps</b>: place <b>100 nF (0.1 &mu;F) ceramic</b> as close as possible to every MCU <code>VCC/GND</code> pair to supply high-frequency switching currents, plus 4.7–10 &mu;F bulk cap."
          ]
        },
        {
          heading: "Voltage Dividers & ADC Impedance",
          bullets: [
            "<code>V_out = V_in * R2 / (R1 + R2)</code>. Never use a resistive divider as a power supply for an active load!",
            "For ADC sensing (e.g., battery voltage), keep divider impedance &le; 10 k&Omega; (or add a 100 nF cap / op-amp buffer) so the ADC's sample-and-hold capacitor charges accurately."
          ]
        },
        {
          heading: "MOSFET vs BJT & Flyback Diodes",
          bullets: [
            "<b>MOSFET</b>: voltage-controlled (high gate impedance, negligible DC gate current), low <code>R_DS(on)</code>, fast switching—preferred for MCU load switching. Add a 10 k&Omega; gate pull-down so it stays OFF during MCU reset.",
            "<b>BJT</b>: current-controlled (<code>I_C = &beta; * I_B</code>), <code>V_CE(sat) ~ 0.2V</code>, needs base resistor.",
            "<b>Flyback diode</b>: placed in reverse-parallel across inductive loads (relays, motors, solenoids) to give collapsing magnetic current a safe path (<code>V = L * di/dt</code>), preventing destructive voltage spikes."
          ]
        }
      ],
      codeExamples: [
        {
          title: "Voltage Divider & I2C Pull-Up Sanity Check (C Helper)",
          code: `// Compute ADC battery voltage with R1 (top) and R2 (bottom) in Ohms
uint32_t read_battery_mv(uint16_t adc_raw, uint32_t vref_mv,
                         uint32_t r1_ohm, uint32_t r2_ohm) {
  uint32_t v_pin_mv = ((uint32_t)adc_raw * vref_mv) / 4095U; // 12-bit ADC
  return (v_pin_mv * (r1_ohm + r2_ohm)) / r2_ohm;
}`
        }
      ],
      qa: [
        {
          q: "Why place a 100 nF capacitor right next to MCU VCC pins even if the power supply already has a 100 uF cap?",
          tag: "Frequently Asked",
          a: "PCB traces have inductance. A distant 100 &mu;F electrolytic/bulk cap cannot respond to nanosecond current spikes when thousands of CMOS gates switch simultaneously. A local 100 nF ceramic cap with low ESL/ESR acts as an instant charge reservoir right at the pin.",
          tip: "Mention trace inductance and high-frequency impedance (ESL)."
        },
        {
          q: "What happens if you omit the flyback diode across a relay coil driven by a MOSFET?",
          tag: "Frequently Asked",
          a: "When the MOSFET turns OFF, inductor current cannot stop instantaneously (<code>V = L * di/dt</code>). The coil generates a massive positive voltage spike at the MOSFET drain, avalanching or destroying the transistor and resetting the MCU.",
          tip: "Also note the diode is placed in <b>reverse bias</b> during normal ON operation."
        },
        {
          q: "What is the role of the 10 kOhm resistor between an MCU GPIO and a MOSFET gate to GND?",
          tag: "Practical",
          a: "During MCU reset/boot, GPIO pins default to high-impedance (floating) inputs. Without a gate pull-down resistor, stray charge can turn the MOSFET partially ON, activating motors/heaters unexpectedly.",
          tip: "Often paired with a small series gate resistor (22–100 &Omega;) to damp ringing."
        },
        {
          q: "How do you choose I2C pull-up resistor limits (R_min and R_max)?",
          tag: "Deep Dive",
          a: "<code>R_min = (VCC - V_OL) / I_OL</code> (so the pin can still pull the line cleanly below 0.4 V without exceeding max sink current, typically ~1 k&Omega; at 3.3 V). <code>R_max = t_r / (0.8473 * C_bus)</code> (so rise time meets the I2C spec for the bus capacitance).",
          tip: "Knowing both the current floor (R_min) and RC rise-time ceiling (R_max) nails this question."
        }
      ],
      quiz: [
        {
          type: "MCQ",
          prompt: "You connect a 100 k&Omega; pull-up on a 400 kHz I2C bus with 100 pF bus capacitance, and communication fails. Why?",
          options: [
            "100 kOhm draws too much current from VCC",
            "The RC rise time (~8.5 us) is far slower than the 400 kHz spec (300 ns max)",
            "I2C requires pull-down resistors",
            "100 pF shorts DC to ground"
          ],
          answer: 1,
          explanation: "Fast-mode I2C (400 kHz) requires rise time <code>t_r &le; 300 ns</code>. With 100 k&Omega; and 100 pF, <code>t_r &approx; 0.85 * R * C &approx; 8.5 &mu;s</code>—far too slow!"
        },
        {
          type: "MCQ",
          prompt: "Where is a flyback (freewheeling) diode connected for an inductive relay coil?",
          options: [
            "In series with the MCU GPIO pin",
            "In reverse-parallel across the relay coil (cathode to VCC, anode to MOSFET drain)",
            "In forward-parallel across the coil",
            "Between MOSFET gate and source"
          ],
          answer: 1,
          explanation: "Reverse-parallel across the coil blocks current while the coil is energized, then conducts safely to recirculate current when the MOSFET turns off."
        },
        {
          type: "MCQ",
          prompt: "A 5 V signal feeds a voltage divider with <code>R1 = 10 k&Omega;</code> (top) and <code>R2 = 10 k&Omega;</code> (bottom) into an MCU ADC. What is the unloaded output voltage?",
          options: ["1.67 V", "2.50 V", "3.33 V", "5.00 V"],
          answer: 1,
          explanation: "<code>V_out = 5 V * 10k / (10k + 10k) = 2.50 V</code>."
        },
        {
          type: "MCQ",
          prompt: "Why is a logic-level N-channel MOSFET usually preferred over an NPN BJT for switching a 2 A load from a 3.3 V MCU?",
          options: [
            "MOSFETs require continuous base current",
            "MOSFETs are voltage-driven (near-zero DC gate current) and have very low R_DS(on) losses",
            "BJTs cannot switch DC loads",
            "MOSFETs do not need a ground connection"
          ],
          answer: 1,
          explanation: "Driving 2 A with a BJT requires ~100–200 mA of base current (exceeding an MCU GPIO's 20 mA limit), whereas a MOSFET gate draws virtually zero steady-state current."
        }
      ]
    }
  ];

  // Application state
  const state = {
    activeTopicId: TOPICS[0].id,
    activeTab: "notes", // 'notes' | 'qa' | 'quiz'
    searchQuery: "",
    filterMode: "all", // 'all' | 'pending' | 'mastered'
    // Per-topic in-session quiz selections: { [topicId]: { [qIndex]: selectedOptionIndex } }
    quizAnswers: {}
  };

  function getTopicFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const qTopic = params.get("topic");
      const hashTopic = window.location.hash ? window.location.hash.slice(1) : "";
      const target = qTopic || hashTopic;
      if (target && TOPICS.some((t) => t.id === target)) {
        return target;
      }
    } catch (_) {
      // Ignore URL parse errors
    }
    return null;
  }

  function getSavedQuizzes() {
    if (window.CircuitPlatform && typeof CircuitPlatform.getProgress === "function") {
      return CircuitPlatform.getProgress().quizzes || {};
    }
    return {};
  }

  function highlightCode(code) {
    if (window.CircuitPlatform && typeof CircuitPlatform.highlightCpp === "function") {
      return CircuitPlatform.highlightCpp(code);
    }
    return String(code)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function updateHeroStats() {
    const saved = getSavedQuizzes();
    const totalTopics = TOPICS.length;
    let attempted = 0;
    let passed = 0;

    for (const topic of TOPICS) {
      const rec = saved[topic.id];
      if (rec && rec.total > 0) {
        attempted++;
        if (rec.score / rec.total >= 0.8) {
          passed++;
        }
      }
    }

    const readiness = Math.round((passed / totalTopics) * 100);

    const attemptedEl = document.getElementById("stat-attempted");
    const passedEl = document.getElementById("stat-passed");
    const readinessEl = document.getElementById("stat-readiness");
    const barEl = document.getElementById("stat-readiness-bar");

    if (attemptedEl) attemptedEl.textContent = `${attempted} / ${totalTopics}`;
    if (passedEl) passedEl.textContent = `${passed} / ${totalTopics}`;
    if (readinessEl) readinessEl.textContent = `${readiness}%`;
    if (barEl) barEl.style.width = `${readiness}%`;
  }

  function renderSidebar() {
    const listEl = document.getElementById("iv-topic-list");
    if (!listEl) return;

    const saved = getSavedQuizzes();
    const query = state.searchQuery.trim().toLowerCase();

    const filtered = TOPICS.filter((t) => {
      const rec = saved[t.id];
      const isPassed = rec && rec.total > 0 && rec.score / rec.total >= 0.8;
      const isAttempted = Boolean(rec && rec.total > 0);

      if (state.filterMode === "pending" && isAttempted) return false;
      if (state.filterMode === "mastered" && !isPassed) return false;

      if (query) {
        const hay = `${t.title} ${t.shortTitle} ${t.subtitle} ${t.companies.join(" ")}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="padding:14px 8px;color:var(--text-muted);font-size:12.5px;text-align:center;">No topics match this filter.</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((t) => {
        const isActive = t.id === state.activeTopicId;
        const rec = saved[t.id];
        let badgeHtml = `<span class="iv-topic-score">New</span>`;
        if (rec && rec.total > 0) {
          const pct = rec.score / rec.total;
          const cls = pct >= 0.8 ? "passed" : "attempted";
          badgeHtml = `<span class="iv-topic-score ${cls}">${rec.score}/${rec.total}</span>`;
        }
        return `
          <button
            type="button"
            class="iv-topic-btn${isActive ? " active" : ""}"
            data-topic-id="${t.id}"
            title="${escapeHtml(t.title)}"
          >
            <span class="iv-topic-btn-left">
              <span class="iv-topic-num">${t.num}</span>
              <span class="iv-topic-title">${escapeHtml(t.shortTitle)}</span>
            </span>
            ${badgeHtml}
          </button>
        `;
      })
      .join("");
  }

  function renderNotesTab(topic) {
    const notesGrid = topic.notes
      .map(
        (n) => `
      <div class="iv-note-card">
        <h4>${escapeHtml(n.heading)}</h4>
        <ul>
          ${n.bullets.map((b) => `<li>${b}</li>`).join("")}
        </ul>
      </div>
    `
      )
      .join("");

    let tableHtml = "";
    if (topic.table) {
      tableHtml = `
        <div class="iv-table-wrap">
          <table class="iv-table">
            <thead>
              <tr>${topic.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>
            </thead>
            <tbody>
              ${topic.table.rows
                .map(
                  (row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    const codeHtml = topic.codeExamples
      .map(
        (ex, idx) => `
      <div class="iv-code-wrap">
        <div class="iv-code-header">
          <span class="iv-code-title">C / Firmware Example: ${escapeHtml(ex.title)}</span>
          <button type="button" class="btn btn-secondary btn-sm iv-copy-btn" data-code-idx="${idx}">
            📋 Copy Code
          </button>
        </div>
        <pre class="code-pre"><code>${highlightCode(ex.code)}</code></pre>
      </div>
    `
      )
      .join("");

    return `
      <div class="card">
        <div class="iv-section-grid">${notesGrid}</div>
        ${tableHtml}
        ${codeHtml}
        <div class="iv-tab-footer">
          <span style="font-size:12.5px;color:var(--text-muted);">
            Reviewed the key concepts? Practice real company questions next.
          </span>
          <button type="button" class="btn btn-primary" data-switch-tab="qa">
            Next: Company Q&amp;A (${topic.qa.length}) &rarr;
          </button>
        </div>
      </div>
    `;
  }

  function renderQaTab(topic) {
    const itemsHtml = topic.qa
      .map((item, idx) => {
        const tagCls =
          item.tag === "Trap Question"
            ? "amber"
            : item.tag === "Frequently Asked"
            ? "teal"
            : "green";
        return `
        <div class="iv-qa-item" data-qa-idx="${idx}">
          <button type="button" class="iv-qa-trigger" aria-expanded="false">
            <span>Q${idx + 1}. ${escapeHtml(item.q)}</span>
            <span class="iv-qa-right">
              <span class="badge-chip ${tagCls}">${escapeHtml(item.tag)}</span>
              <span class="iv-qa-chevron">▼</span>
            </span>
          </button>
          <div class="iv-qa-body">
            <p class="iv-qa-answer">${item.a}</p>
            <div class="iv-qa-tip"><strong>Interviewer Tip:</strong> ${escapeHtml(item.tip)}</div>
          </div>
        </div>
      `;
      })
      .join("");

    return `
      <div class="card">
        <div class="iv-qa-toolbar">
          <div>
            <h3 style="margin:0 0 2px;font-size:16px;">Common Company Interview Questions</h3>
            <span style="font-size:12.5px;color:var(--text-muted);">Click any question to reveal the model answer and interviewer tip.</span>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-secondary btn-sm" id="iv-expand-all">Expand All</button>
            <button type="button" class="btn btn-ghost btn-sm" id="iv-collapse-all">Collapse All</button>
          </div>
        </div>
        <div class="iv-qa-list">${itemsHtml}</div>
        <div class="iv-tab-footer">
          <button type="button" class="btn btn-secondary" data-switch-tab="notes">&larr; Back to Notes</button>
          <button type="button" class="btn btn-primary" data-switch-tab="quiz">
            Take Topic Quiz (${topic.quiz.length} Qs) &rarr;
          </button>
        </div>
      </div>
    `;
  }

  function renderQuizTab(topic) {
    const saved = getSavedQuizzes()[topic.id];
    const answers = state.quizAnswers[topic.id] || {};
    const total = topic.quiz.length;
    const answeredCount = Object.keys(answers).length;
    let correctCount = 0;

    for (let i = 0; i < total; i++) {
      if (answers[i] === topic.quiz[i].answer) {
        correctCount++;
      }
    }

    const bestText =
      saved && saved.total > 0
        ? `Best Saved Score: <strong>${saved.score} / ${saved.total}</strong> (${Math.round(
            (saved.score / saved.total) * 100
          )}%)`
        : "Not yet recorded";

    const questionsHtml = topic.quiz
      .map((q, qIdx) => {
        const chosen = answers[qIdx];
        const isAnswered = typeof chosen === "number";
        const isCorrect = isAnswered && chosen === q.answer;
        const typeCls =
          q.type === "Spot the Bug" ? "red" : q.type === "Code Output" ? "amber" : "teal";

        const codeBlock = q.code
          ? `<pre class="code-pre" style="margin-bottom:10px;"><code>${highlightCode(q.code)}</code></pre>`
          : "";

        const optsHtml = q.options
          .map((opt, optIdx) => {
            let cls = "quiz-opt";
            if (isAnswered) {
              if (optIdx === q.answer) cls += " correct";
              else if (optIdx === chosen) cls += " wrong";
            }
            const letter = String.fromCharCode(65 + optIdx);
            return `
              <button
                type="button"
                class="${cls}"
                data-q-idx="${qIdx}"
                data-opt-idx="${optIdx}"
                ${isAnswered ? "disabled" : ""}
              >
                <span class="iv-quiz-opt-key">${letter}</span>
                <span>${escapeHtml(opt)}</span>
              </button>
            `;
          })
          .join("");

        const explainHtml = isAnswered
          ? `
            <div class="iv-quiz-explain ${isCorrect ? "ok" : "bad"}">
              <strong>${isCorrect ? "✅ Correct!" : "❌ Incorrect."}</strong>
              ${q.explanation}
            </div>
          `
          : "";

        return `
          <div class="quiz-card">
            <div class="iv-quiz-qhead">
              <span class="badge-chip ${typeCls}">${escapeHtml(q.type)}</span>
              <span style="font-size:12px;font-weight:700;color:var(--text-muted);">Question ${
                qIdx + 1
              } of ${total}</span>
            </div>
            <p class="iv-quiz-prompt">${q.prompt}</p>
            ${codeBlock}
            <div>${optsHtml}</div>
            ${explainHtml}
          </div>
        `;
      })
      .join("");

    const summaryHtml =
      answeredCount === total
        ? `
        <div class="iv-quiz-summary">
          <div>
            <div style="font-size:15px;font-weight:800;color:var(--text-main);">
              Quiz Complete: ${correctCount} / ${total} (${Math.round((correctCount / total) * 100)}%)
            </div>
            <div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">
              Score saved to your CircuitLab Studio progress. ${
                correctCount / total >= 0.8
                  ? "Topic mastered! Great job."
                  : "Score 80%+ to mark this topic as mastered."
              }
            </div>
          </div>
          <button type="button" class="btn btn-secondary" id="iv-retake-quiz">↻ Retake Quiz</button>
        </div>
      `
        : "";

    return `
      <div>
        <div class="iv-quiz-banner">
          <div style="font-size:13px;">
            Progress: <strong>${answeredCount} / ${total}</strong> answered &bull;
            Current Score: <strong>${correctCount}</strong> &bull;
            ${bestText}
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="iv-retake-quiz">↻ Reset Attempt</button>
        </div>
        <div class="iv-quiz-list">${questionsHtml}</div>
        ${summaryHtml}
      </div>
    `;
  }

  function renderMain() {
    const mainEl = document.getElementById("iv-main-content");
    if (!mainEl) return;

    const topicIdx = TOPICS.findIndex((t) => t.id === state.activeTopicId);
    const topic = TOPICS[topicIdx >= 0 ? topicIdx : 0];
    const saved = getSavedQuizzes()[topic.id];

    const companyChips = topic.companies
      .map((c) => `<span class="badge-chip">${escapeHtml(c)}</span>`)
      .join("");

    let scoreBadge = `<span class="badge-chip">Quiz: Not Attempted</span>`;
    if (saved && saved.total > 0) {
      const pct = Math.round((saved.score / saved.total) * 100);
      const cls = pct >= 80 ? "green" : "amber";
      scoreBadge = `<span class="badge-chip ${cls}">Best Score: ${saved.score}/${saved.total} (${pct}%)</span>`;
    }

    const prevDisabled = topicIdx <= 0 ? "disabled" : "";
    const nextDisabled = topicIdx >= TOPICS.length - 1 ? "disabled" : "";

    let tabBody = "";
    if (state.activeTab === "notes") tabBody = renderNotesTab(topic);
    else if (state.activeTab === "qa") tabBody = renderQaTab(topic);
    else tabBody = renderQuizTab(topic);

    mainEl.innerHTML = `
      <div class="card">
        <div class="iv-topic-header">
          <div>
            <div class="iv-topic-meta">
              <span class="badge-chip teal">Topic ${topic.num} of ${TOPICS.length}</span>
              ${scoreBadge}
              ${companyChips}
            </div>
            <h2>${escapeHtml(topic.title)}</h2>
            <p class="iv-topic-subtitle">${escapeHtml(topic.subtitle)}</p>
          </div>
          <div class="iv-nav-arrows">
            <button type="button" class="btn btn-secondary btn-sm" id="iv-prev-topic" ${prevDisabled}>&larr; Prev</button>
            <button type="button" class="btn btn-secondary btn-sm" id="iv-next-topic" ${nextDisabled}>Next &rarr;</button>
          </div>
        </div>

        <div class="pill-tabs" style="margin-top:16px;margin-bottom:0;" role="tablist">
          <button type="button" class="pill-tab${state.activeTab === "notes" ? " active" : ""}" data-tab="notes">
            📖 Revision Notes &amp; Code
          </button>
          <button type="button" class="pill-tab${state.activeTab === "qa" ? " active" : ""}" data-tab="qa">
            💬 Company Q&amp;A (${topic.qa.length})
          </button>
          <button type="button" class="pill-tab${state.activeTab === "quiz" ? " active" : ""}" data-tab="quiz">
            🧪 Topic Quiz (${topic.quiz.length} Qs)
          </button>
        </div>
      </div>

      ${tabBody}
    `;
  }

  function renderAll() {
    updateHeroStats();
    renderSidebar();
    renderMain();
  }

  function selectTopic(topicId) {
    if (!TOPICS.some((t) => t.id === topicId)) return;
    state.activeTopicId = topicId;
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", `#${topicId}`);
    }
    renderAll();
  }

  function handleQuizOption(qIdx, optIdx) {
    const topic = TOPICS.find((t) => t.id === state.activeTopicId);
    if (!topic) return;

    if (!state.quizAnswers[topic.id]) {
      state.quizAnswers[topic.id] = {};
    }
    if (typeof state.quizAnswers[topic.id][qIdx] === "number") {
      return; // Already answered
    }

    state.quizAnswers[topic.id][qIdx] = optIdx;

    const total = topic.quiz.length;
    const answers = state.quizAnswers[topic.id];
    if (Object.keys(answers).length === total) {
      let score = 0;
      for (let i = 0; i < total; i++) {
        if (answers[i] === topic.quiz[i].answer) score++;
      }
      if (window.CircuitPlatform && typeof CircuitPlatform.saveQuizScore === "function") {
        CircuitPlatform.saveQuizScore(topic.id, score, total);
      }
      if (window.CircuitPlatform && typeof CircuitPlatform.showToast === "function") {
        const pct = Math.round((score / total) * 100);
        CircuitPlatform.showToast(
          pct >= 80
            ? `🎉 ${topic.shortTitle}: ${score}/${total} (${pct}%) — Topic Mastered!`
            : `📝 ${topic.shortTitle}: ${score}/${total} (${pct}%) saved.`
        );
      }
    }

    renderAll();
  }

  function bindEvents() {
    const searchEl = document.getElementById("iv-topic-search");
    if (searchEl) {
      searchEl.addEventListener("input", (e) => {
        state.searchQuery = e.target.value || "";
        renderSidebar();
      });
    }

    document.querySelectorAll(".iv-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filterMode = btn.getAttribute("data-filter") || "all";
        document.querySelectorAll(".iv-filter-btn").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        renderSidebar();
      });
    });

    const listEl = document.getElementById("iv-topic-list");
    if (listEl) {
      listEl.addEventListener("click", (e) => {
        const btn = e.target.closest(".iv-topic-btn");
        if (!btn) return;
        const id = btn.getAttribute("data-topic-id");
        if (id) selectTopic(id);
      });
    }

    const mainEl = document.getElementById("iv-main-content");
    if (mainEl) {
      mainEl.addEventListener("click", (e) => {
        const tabBtn = e.target.closest("[data-tab], [data-switch-tab]");
        if (tabBtn) {
          const nextTab = tabBtn.getAttribute("data-tab") || tabBtn.getAttribute("data-switch-tab");
          if (nextTab) {
            state.activeTab = nextTab;
            renderMain();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
          return;
        }

        if (e.target.closest("#iv-prev-topic")) {
          const idx = TOPICS.findIndex((t) => t.id === state.activeTopicId);
          if (idx > 0) selectTopic(TOPICS[idx - 1].id);
          return;
        }

        if (e.target.closest("#iv-next-topic")) {
          const idx = TOPICS.findIndex((t) => t.id === state.activeTopicId);
          if (idx >= 0 && idx < TOPICS.length - 1) selectTopic(TOPICS[idx + 1].id);
          return;
        }

        const copyBtn = e.target.closest(".iv-copy-btn");
        if (copyBtn) {
          const idx = Number(copyBtn.getAttribute("data-code-idx"));
          const topic = TOPICS.find((t) => t.id === state.activeTopicId);
          const code = topic && topic.codeExamples[idx] ? topic.codeExamples[idx].code : "";
          if (code && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).then(() => {
              if (window.CircuitPlatform && CircuitPlatform.showToast) {
                CircuitPlatform.showToast("Code copied to clipboard!");
              }
            });
          }
          return;
        }

        const qaTrigger = e.target.closest(".iv-qa-trigger");
        if (qaTrigger) {
          const item = qaTrigger.closest(".iv-qa-item");
          if (item) {
            const isOpen = item.classList.toggle("open");
            qaTrigger.setAttribute("aria-expanded", String(isOpen));
          }
          return;
        }

        if (e.target.closest("#iv-expand-all")) {
          mainEl.querySelectorAll(".iv-qa-item").forEach((item) => {
            item.classList.add("open");
            const trig = item.querySelector(".iv-qa-trigger");
            if (trig) trig.setAttribute("aria-expanded", "true");
          });
          return;
        }

        if (e.target.closest("#iv-collapse-all")) {
          mainEl.querySelectorAll(".iv-qa-item").forEach((item) => {
            item.classList.remove("open");
            const trig = item.querySelector(".iv-qa-trigger");
            if (trig) trig.setAttribute("aria-expanded", "false");
          });
          return;
        }

        const optBtn = e.target.closest(".quiz-opt[data-q-idx]");
        if (optBtn) {
          const qIdx = Number(optBtn.getAttribute("data-q-idx"));
          const optIdx = Number(optBtn.getAttribute("data-opt-idx"));
          handleQuizOption(qIdx, optIdx);
          return;
        }

        if (e.target.closest("#iv-retake-quiz")) {
          delete state.quizAnswers[state.activeTopicId];
          renderMain();
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (window.CircuitPlatform && typeof CircuitPlatform.renderNav === "function") {
      CircuitPlatform.renderNav("interview");
    }

    const urlTopic = getTopicFromUrl();
    if (urlTopic) {
      state.activeTopicId = urlTopic;
    }

    bindEvents();
    renderAll();
  });
})();
