// -----------------------------------------------------------------------------
// async_fifo.sv : dual-clock (asynchronous) FIFO, Gray-code pointer crossing
//
// - Write side and read side run on unrelated clocks (wclk, rclk).
// - FIFO capacity = 2**ADDR_WIDTH entries (pointers carry one extra MSB).
// - Read data is "first word fall through": rdata always shows the oldest
//   entry whenever rempty = 0. A read (rinc) just moves to the next entry.
// - Flags are registered and pessimistic (see handover sheet, section 6).
// - Memory array is not reset (contents are only valid after being written).
// - ADDR_WIDTH must be >= 2 (full-compare uses the top two Gray bits).
// -----------------------------------------------------------------------------
module async_fifo #(
  parameter int DATA_WIDTH = 8,
  parameter int ADDR_WIDTH = 4          // depth = 2**ADDR_WIDTH
) (
  // write domain
  input  logic                  wclk,
  input  logic                  wrst_n,   // async assert, sync to wclk on release
  input  logic                  winc,     // write request
  input  logic [DATA_WIDTH-1:0] wdata,
  output logic                  wfull,
  // read domain
  input  logic                  rclk,
  input  logic                  rrst_n,   // async assert, sync to rclk on release
  input  logic                  rinc,     // read request
  output logic [DATA_WIDTH-1:0] rdata,
  output logic                  rempty
);

  localparam int DEPTH = 1 << ADDR_WIDTH;

  // storage
  logic [DATA_WIDTH-1:0] mem [0:DEPTH-1];

  // write-domain state
  logic [ADDR_WIDTH:0] wbin, wgray;            // binary and Gray write pointer
  logic [ADDR_WIDTH:0] wq1_rgray, wq2_rgray;   // read pointer, synchronized into wclk

  // read-domain state
  logic [ADDR_WIDTH:0] rbin, rgray;            // binary and Gray read pointer
  logic [ADDR_WIDTH:0] rq1_wgray, rq2_wgray;   // write pointer, synchronized into rclk

  // ---------------------------------------------------------------- write side
  logic                wen;
  logic [ADDR_WIDTH:0] wbin_next, wgray_next;
  logic                wfull_next;

  assign wen        = winc & ~wfull;
  assign wbin_next  = wbin + {{ADDR_WIDTH{1'b0}}, wen};
  assign wgray_next = (wbin_next >> 1) ^ wbin_next;

  // full: next write pointer equals read pointer with the top two bits inverted
  assign wfull_next = (wgray_next == {~wq2_rgray[ADDR_WIDTH:ADDR_WIDTH-1],
                                       wq2_rgray[ADDR_WIDTH-2:0]});

  always_ff @(posedge wclk or negedge wrst_n) begin
    if (!wrst_n) begin
      wbin  <= '0;
      wgray <= '0;
      wfull <= 1'b0;
    end else begin
      wbin  <= wbin_next;
      wgray <= wgray_next;
      wfull <= wfull_next;
    end
  end

  always_ff @(posedge wclk) begin
    if (wen) mem[wbin[ADDR_WIDTH-1:0]] <= wdata;
  end

  // synchronizer: read pointer -> write clock domain
  always_ff @(posedge wclk or negedge wrst_n) begin
    if (!wrst_n) {wq2_rgray, wq1_rgray} <= '0;
    else         {wq2_rgray, wq1_rgray} <= {wq1_rgray, rgray};
  end

  // ----------------------------------------------------------------- read side
  logic                ren;
  logic [ADDR_WIDTH:0] rbin_next, rgray_next;
  logic                rempty_next;

  assign ren         = rinc & ~rempty;
  assign rbin_next   = rbin + {{ADDR_WIDTH{1'b0}}, ren};
  assign rgray_next  = (rbin_next >> 1) ^ rbin_next;

  // empty: next read pointer equals the synchronized write pointer
  assign rempty_next = (rgray_next == rq2_wgray);

  always_ff @(posedge rclk or negedge rrst_n) begin
    if (!rrst_n) begin
      rbin   <= '0;
      rgray  <= '0;
      rempty <= 1'b1;
    end else begin
      rbin   <= rbin_next;
      rgray  <= rgray_next;
      rempty <= rempty_next;
    end
  end

  assign rdata = mem[rbin[ADDR_WIDTH-1:0]];

  // synchronizer: write pointer -> read clock domain
  always_ff @(posedge rclk or negedge rrst_n) begin
    if (!rrst_n) {rq2_wgray, rq1_wgray} <= '0;
    else         {rq2_wgray, rq1_wgray} <= {rq1_wgray, wgray};
  end

wire [ADDR_WIDTH :0] count = wbin - rbin;
endmodule
