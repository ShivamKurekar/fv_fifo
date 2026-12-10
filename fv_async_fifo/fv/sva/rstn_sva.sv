module async_fifo_rstn_sva #(
  parameter int DATA_WIDTH = 8,
  parameter int ADDR_WIDTH = 4          // depth = 2**ADDR_WIDTH
) (
  // write domain
  input  logic                  wclk,
  input  logic                  wrst_n,   // async assert, sync to wclk on release
  input  logic                  winc,     // write request
  input  logic [DATA_WIDTH-1:0] wdata,
  input	 logic                  wfull,
  // read domain
  input  logic                  rclk,
  input  logic                  rrst_n,   // async assert, sync to rclk on release
  input  logic                  rinc,     // read request
  input	logic [DATA_WIDTH-1:0] rdata,
  input logic                  rempty,
  input logic [ADDR_WIDTH:0] wbin, wgray,
  input logic [ADDR_WIDTH:0] rbin, rgray

);

// when reset is asserted it should clear the registers
a_wrst: assert property (
	@(posedge wclk)
	!wrst_n |-> (wfull == '0 && wbin == '0 && wgray == '0)
);

a_rrst: assert property (
	@(posedge rclk)
	!rrst_n |-> (rempty == '1 && rbin == '0 && rgray == '0)
);
endmodule


bind async_fifo async_fifo_rstn_sva #(.DATA_WIDTH(DATA_WIDTH), .ADDR_WIDTH(ADDR_WIDTH)) inst (.*);
