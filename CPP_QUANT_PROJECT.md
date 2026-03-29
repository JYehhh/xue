# C++ Quantitative Developer Project: Low-Latency Order Book & Market Making

A single project that covers the full breadth of what a quant dev touches — market microstructure,
binary protocol parsing, performance engineering, strategy implementation, and low-latency systems.
Each phase is independently completable and teaches something distinct.

---

## Why This Project

Quant trading firms (Jane Street, Hudson River Trading, Citadel, Jump Trading) care about three things:
1. You understand market microstructure — how exchanges actually work
2. You can write high-performance C++ — not just correct, but fast and measurably so
3. You understand *why* things are slow and can fix them with targeted, principled optimisations

This project hits all three. A repo with benchmarked latency numbers, a real binary protocol parser,
and a backtest on real historical data is a more credible signal than almost any other portfolio project.

---

## Phase 1: The Limit Order Book

### What it is
The limit order book is the core data structure of every exchange. It maintains two sorted lists:
- **Bids** — buy orders, sorted highest price first
- **Asks** — sell orders, sorted lowest price first

When the best bid >= best ask, a match occurs and a trade is executed.

### What to build
- Accept three instruction types: `ADD`, `CANCEL`, `MODIFY`
- Maintain sorted price levels on both sides
- Matching engine: when a new order crosses the spread, fill it against resting orders
- Top-of-book feed: after every event, emit best bid price/size and best ask price/size

### Data structure choices (this is where the learning is)
The naive choice is `std::map<price, queue<Order>>`. It works. Then you benchmark it and find out why
it's too slow for production:
- `std::map` is a red-black tree — every operation involves pointer chasing through heap-allocated nodes
- Pointer chasing = cache misses = slow

Alternatives to explore and benchmark against each other:
- **Sorted `std::vector`** — contiguous memory, cache-friendly, but O(n) insertion
- **`std::array` with a fixed price range** — index directly by price, O(1) access, but memory intensive
- **Intrusive linked list** — orders point to each other directly, no extra allocations

### Key concepts introduced
- CPU cache lines (64 bytes) and why contiguous memory beats pointer structures
- The difference between Big-O complexity and real-world performance
- Memory layout and its effect on throughput

### Milestone
An order book that can process 1 million order events and report median/99th percentile latency
per operation (add, cancel, modify, match).

---

## Phase 2: NASDAQ ITCH 5.0 Feed Parser

### What it is
ITCH is the binary protocol NASDAQ uses to distribute market data. It is publicly documented and
sample data files are freely available. It is the real thing — the same format that quant firms
parse in production.

Every message is a raw sequence of bytes in a defined layout:

```
[2 bytes: message length][1 byte: message type][...fixed-width fields]
```

Example: an Add Order message (type 'A') contains:
- 2 bytes: stock locate
- 2 bytes: tracking number
- 6 bytes: timestamp (nanoseconds since midnight)
- 8 bytes: order reference number
- 1 byte: buy/sell indicator
- 4 bytes: shares
- 8 bytes: stock symbol (space-padded)
- 4 bytes: price (in ten-thousandths of a dollar)

### What to build
- A binary file reader that streams ITCH messages
- A parser for each message type: Add Order, Cancel Order, Delete Order, Replace Order, Trade
- A replay engine that feeds parsed messages into your Phase 1 order book in timestamp order
- A reconstruction of the full order book state at any point in time during the trading day

### Why zero-copy matters
The naive approach allocates a new struct for every message. At millions of messages per second,
this hammers the allocator. The fast approach:
- Read bytes directly into a fixed buffer
- Use `reinterpret_cast` to interpret the buffer as the message struct in place
- Process it, then overwrite the buffer with the next message
- Zero heap allocations in the hot path

### Key concepts introduced
- Binary protocol parsing and struct packing (`__attribute__((packed))`, `#pragma pack`)
- Endianness — ITCH is big-endian, x86 is little-endian, so byte swapping is required (`ntohs`, `ntohl`)
- Zero-copy design: processing data in place without allocating
- `reinterpret_cast` and when it is and isn't safe

### Where to get the data
NASDAQ publishes sample ITCH data files on their website under "Historical Data". The spec document
(NASDAQ TotalView-ITCH 5.0) is freely downloadable and defines every message type precisely.

### Milestone
A parser that reads a full day's ITCH file, reconstructs the order book for a single stock tick by
tick, and prints the top-of-book state at the end of each second throughout the trading day.

---

## Phase 3: Profiling and Performance Engineering

This is the core of the project. Do not skip it or rush it. This is what separates a quant dev
from a general software engineer.

### The rule: measure first, optimise second
Never guess what is slow. Profile, find the bottleneck, fix it, measure again.

### Tools

**`google/benchmark`**
A microbenchmarking library. Wrap individual operations (order insertion, cancellation, matching)
and get statistically reliable latency numbers with median, mean, and percentiles.

```cpp
static void BM_OrderInsert(benchmark::State& state) {
    OrderBook book;
    for (auto _ : state) {
        book.add({.price = 10000, .size = 100, .side = Side::Bid});
    }
}
BENCHMARK(BM_OrderInsert);
```

**`perf stat`**
Linux performance counters. Run your binary under `perf stat` and get:
- `cache-misses` — how often the CPU waited for data from RAM instead of cache
- `branch-misses` — how often the CPU guessed the wrong branch and had to restart
- `instructions per cycle` — a measure of how efficiently the CPU is being used

**`perf record` + `perf report`**
Samples the call stack at high frequency and shows you exactly which functions are consuming the
most CPU time. Run this on your replay engine to find the hot path.

**Valgrind / Cachegrind**
Simulates the CPU cache and tells you exactly which lines of code are causing cache misses.
Slower than `perf` but more precise for identifying specific cache problems.

### Optimisations to implement and benchmark

**Object pool**
Pre-allocate a large array of `Order` objects at startup. Instead of `new Order(...)` on every add,
take one from the pool. Instead of `delete`, return it. Eliminates allocator overhead entirely.

```cpp
class OrderPool {
    std::array<Order, 1'000'000> pool;
    std::stack<Order*> free_list;
public:
    Order* acquire();
    void release(Order*);
};
```

**Cache line alignment**
If a frequently-accessed struct straddles two cache lines, every access fetches two cache lines
instead of one. Align hot structs to 64 bytes:

```cpp
struct alignas(64) PriceLevel {
    int64_t price;
    int64_t total_size;
    // ...
};
```

**False sharing**
If two threads write to different variables that share a cache line, they invalidate each other's
cache constantly. Pad structs so thread-local data sits on its own cache line.

**Branch elimination**
The CPU predicts branches. Unpredictable branches (50/50 outcomes) cause pipeline stalls.
Replace conditional logic in the hot path with branchless alternatives using arithmetic or
bit manipulation.

**`std::vector` reserve**
If a vector needs to grow, it reallocates and copies. In the hot path, always `reserve()` upfront.

### What to document
For each optimisation:
1. What you changed
2. The `perf stat` output before and after
3. The `google/benchmark` latency numbers before and after
4. Why you think it worked (cache miss reduction, branch elimination, etc.)

This documented analysis is what you show in interviews.

### Milestone
A benchmark report showing order book operation latency at each stage of optimisation. Target:
sub-microsecond median latency for add/cancel operations on the optimised book.

---

## Phase 4: Market Making Strategy

### What a market maker does
A market maker simultaneously quotes a bid (willing to buy) and an ask (willing to sell), slightly
below and above the current mid-price. They profit from the spread — buying at the bid and selling
at the ask repeatedly. Their risk is **adverse selection**: trading against someone who knows
something they don't (e.g. a large informed order is about to move the price).

### Components to implement

**Quote generation**
Given the current mid-price, generate a bid and ask at a fixed offset (the half-spread):

```
mid  = (best_bid + best_ask) / 2
bid  = mid - half_spread
ask  = mid + half_spread
```

**Inventory management**
If you buy more than you sell, you accumulate a long position. If prices fall, you lose money.
Skew your quotes to encourage the other side:
- Long inventory → lower your bid (buy less aggressively) and lower your ask (sell more aggressively)
- Short inventory → raise your bid, raise your ask

```
bid = mid - half_spread - inventory_skew * inventory
ask = mid + half_spread - inventory_skew * inventory
```

**Adverse selection detection**
If every trade you do goes immediately against you (you buy and price drops, you sell and price
rises), you are being picked off by informed traders. Widen your spread when:
- Order flow imbalance is high (many more buys than sells hitting your quotes)
- Price volatility has spiked recently
- Your recent trades have all been losers

**Fill simulation**
In the backtest, assume your order fills when the market trades through your price. Track:
- PnL per trade
- Cumulative PnL over the day
- Maximum drawdown
- Sharpe ratio (if you have enough trades)

### Running the backtest
Feed the ITCH replay from Phase 2 through the strategy. For each top-of-book update:
1. Strategy recalculates its quotes
2. Check if any market trades crossed your quoted price (simulated fill)
3. Update inventory and PnL

### Key concepts introduced
- Market microstructure: bid-ask spread, adverse selection, inventory risk
- Event-driven architecture: strategy is a pure function of book state changes
- Backtesting methodology and its limitations (you cannot fill at prices that didn't trade)

### Milestone
A backtest on a full day of ITCH data for one stock showing: total trades, total PnL, max
drawdown, and a time-series chart of cumulative PnL throughout the day.

---

## Phase 5: Tick-to-Trade Latency

### What it is
The tick-to-trade path is the time from receiving a market data update to sending an order in
response. In HFT, this is measured in microseconds or nanoseconds. Every microsecond of latency
is an opportunity for a competitor to act first.

### What to build
A multi-threaded pipeline:
- **Thread 1 (market data):** reads from the ITCH feed and publishes top-of-book updates
- **Thread 2 (strategy):** consumes updates, runs the market making logic, emits order instructions
- **Thread 3 (order management):** receives order instructions, simulates sending to exchange

Measure the end-to-end latency: timestamp when the market data event is produced, timestamp when
the resulting order is emitted. The delta is your tick-to-trade latency.

### Optimisations to implement

**Lock-free SPSC queue**
Single-producer single-consumer queue using `std::atomic` and a ring buffer. Passes data between
threads without any mutex or condition variable. A mutex acquisition can take microseconds;
a lock-free queue can take nanoseconds.

```cpp
template<typename T, size_t N>
class SPSCQueue {
    alignas(64) std::atomic<size_t> head{0};
    alignas(64) std::atomic<size_t> tail{0};
    std::array<T, N> buffer;
public:
    bool push(const T& item);
    bool pop(T& item);
};
```

The `alignas(64)` on head and tail prevents false sharing — they must not share a cache line.

**Busy-waiting**
Instead of blocking on a condition variable (which involves the OS scheduler), spin on the atomic:

```cpp
while (!queue.pop(item)) {
    _mm_pause(); // hint to CPU: this is a spin-wait loop
}
```

Burns a full CPU core but eliminates scheduler wakeup latency (~10-50 microseconds).

**CPU core pinning**
Pin each thread to a dedicated physical core so the OS never migrates it:

```cpp
cpu_set_t cpuset;
CPU_ZERO(&cpuset);
CPU_SET(core_id, &cpuset);
pthread_setaffinity_np(thread.native_handle(), sizeof(cpu_set_t), &cpuset);
```

**Huge pages**
The CPU's TLB (Translation Lookaside Buffer) caches virtual-to-physical address mappings.
For large data structures (the order book), TLB misses add latency. Allocating with 2MB huge
pages instead of 4KB standard pages reduces TLB pressure significantly.

**`CLOCK_MONOTONIC_RAW` timestamps**
Use `clock_gettime(CLOCK_MONOTONIC_RAW, ...)` for nanosecond-precision latency measurement.
`std::chrono::high_resolution_clock` may not have sufficient resolution on all platforms.

### Milestone
A latency histogram of tick-to-trade times showing median, 99th percentile, and 99.9th percentile.
Document which optimisations moved each percentile and by how much.

---

## Full Project Structure

```
order-book/
├── src/
│   ├── book/
│   │   ├── order.h              # Order struct
│   │   ├── order_book.h/.cpp    # Core book logic
│   │   ├── matching_engine.h/.cpp
│   │   └── order_pool.h         # Object pool allocator
│   ├── feed/
│   │   ├── itch_parser.h/.cpp   # ITCH binary parser
│   │   └── replay_engine.h/.cpp # Feed replay
│   ├── strategy/
│   │   ├── market_maker.h/.cpp  # Quote generation + inventory
│   │   └── backtest.h/.cpp      # Backtest runner + PnL tracking
│   └── infra/
│       ├── spsc_queue.h         # Lock-free queue
│       └── latency_timer.h      # Nanosecond timestamps
├── bench/
│   └── book_bench.cpp           # google/benchmark suite
├── tests/
│   └── book_tests.cpp           # Unit tests
├── data/
│   └── README.md                # Instructions to download ITCH sample data
└── results/
    └── README.md                # Benchmark results documented here
```

---

## What This Looks Like as a Portfolio Project

The repo should include a `RESULTS.md` documenting:

1. **Order book latency** — median and 99th percentile add/cancel/match times at each phase of optimisation, with `perf stat` output showing cache miss reduction
2. **Parser throughput** — messages parsed per second, memory allocations per message
3. **Strategy backtest** — PnL curve, trade count, Sharpe ratio on real ITCH data
4. **Tick-to-trade latency** — histogram showing nanosecond-level latency with each optimisation applied

This demonstrates to any quant trading firm that you understand the domain, can write fast C++,
and know how to measure and prove it.

---

## Resources

**Books**
- *Trading and Exchanges* — Larry Harris. Market microstructure theory. Read this first.
- *What Every Programmer Should Know About Memory* — Ulrich Drepper. The definitive reference on cache, TLB, and memory layout. Free PDF online.
- *The Art of Writing Efficient Programs* — Fedor Pikus. C++ performance engineering in depth.

**Specifications**
- NASDAQ TotalView-ITCH 5.0 Specification — free on NASDAQ's developer site
- NASDAQ ITCH sample data files — also on NASDAQ's developer site

**Talks (CppCon, YouTube)**
- "Trading at Light Speed" — David Gross, CppCon 2020
- "Low Latency C++ for Fun and Profit" — Carl Cook, CppCon 2017
- "Want fast C++? Know your hardware" — Timur Doumler, CppCon 2016

**Tools**
- `google/benchmark` — microbenchmarking
- `perf` — Linux performance counters (comes with Linux kernel tools)
- `valgrind --tool=cachegrind` — cache simulation
- `heaptrack` — heap allocation profiling
- `hotspot` — GUI frontend for `perf` flame graphs
