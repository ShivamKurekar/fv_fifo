module async_fifo_sva #(
  parameter int DATA_WIDTH = 8,
  parameter int ADDR_WIDTH = 4          // depth = 2**ADDR_WIDTH
) (
  // write domain
  input  logic                  wclk,
  input  logic                  wrst_n,   // async assert, sync to wclk on release
  input  logic                  winc,     // write request
  input	 logic                  wfull,
  // read domain
  input  logic                  rclk,
  input  logic                  rrst_n,   // async assert, sync to rclk on release
  input  logic                  rinc,     // read request
  input  logic                  rempty,
  input  logic [ADDR_WIDTH:0] wbin, wgray,
  input  logic [ADDR_WIDTH:0] rbin, rgray,
  input  logic [ADDR_WIDTH:0] count,
  input  logic [ADDR_WIDTH:0] rq1_wgray, rq2_wgray,
  input  logic [ADDR_WIDTH:0] wq1_rgray, wq2_rgray

);

localparam int DEPTH = 1 << ADDR_WIDTH;

// wr request when fifo is full, should be dropped
a_wr_when_full: assert property (
	@(posedge wclk) disable iff (!wrst_n)
	(winc && wfull) |=> $stable(wbin)
);

// wr is accepted when fifo is not full
a_wr_accp: assert property (
	@(posedge wclk) disable iff (!wrst_n)
	(winc && !wfull) |=> ($past(wbin) == wbin - 1'b1)
);

a_rd_empty: assert property (
	@(posedge rclk) disable iff (!rrst_n)
	(rinc && rempty) |=> $stable(rbin)
);

a_rd_accp: assert property (
	@(posedge rclk) disable iff (!rrst_n)
	(rinc && !rempty) |=> ($past(rbin) == rbin - 1'b1)
);

wire [ADDR_WIDTH :0] occupancy = wbin - rbin;

a_occupancy: assert property (
	occupancy <= DEPTH
);

a_wgray_change: assert property (
	@(posedge wclk) disable iff (!wrst_n)
	$onehot0(wgray ^ $past(wgray))
);

a_rgray_change: assert property (
	@(posedge rclk) disable iff (!rrst_n)
	$onehot0(rgray ^ $past(rgray))
);

// ----------Functions for binary to gray and gray to binary----------

function automatic [ADDR_WIDTH: 0] bin2gray (input [ADDR_WIDTH: 0] b);
	return b ^ (b >> 1);
endfunction

function automatic [ADDR_WIDTH: 0] gray2bin (input [ADDR_WIDTH: 0] g);
	logic [ADDR_WIDTH: 0] b;

	b[ADDR_WIDTH] = g[ADDR_WIDTH];
	for (int i = ADDR_WIDTH - 1; i >= 0; i--)
		b[i] = b[i+1] ^ g[i];
	return b;
endfunction
// --------------------------------------------------------------------
a_wgray_from_wbin: assert property (
	@(posedge wclk) disable iff (!wrst_n)
	wgray == bin2gray(wbin)
);

a_wbin_from_wgray: assert property (
	@(posedge wclk) disable iff (!wrst_n)
	wbin == gray2bin(wgray)
);

a_rgray_from_rbin: assert property (
	@(posedge rclk) disable iff (!rrst_n)
	rgray == bin2gray(rbin)
);

a_rbin_from_rgray: assert property (
	@(posedge rclk) disable iff (!rrst_n)
	rbin == gray2bin(rgray)
);

// for write side to read side
a_s1a: assert property (
	@(posedge rclk) disable iff (!rrst_n)
	$past(rrst_n) |-> (rq1_wgray == $past(wgray))
);

a_s1b: assert property (
	@(posedge rclk) disable iff (!rrst_n)
	$past(rrst_n) |-> (rq2_wgray == $past(rq1_wgray))
);

a_s1c: assert property (
	@(posedge wclk) disable iff (!rrst_n || !wrst_n)
	$past(rrst_n) |-> ((gray2bin(rq2_wgray) - rbin) <= (wbin - rbin))
);

// for read side to write side
a_s2a: assert property (
	@(posedge wclk) disable iff (!wrst_n)
	$past(wrst_n) |-> (wq1_rgray == $past(rgray))
);

a_s2b: assert property (
	@(posedge wclk) disable iff (!wrst_n)
	$past(wrst_n) |-> (wq2_rgray == $past(wq1_rgray))
);

a_s2c: assert property (
	@(posedge wclk) disable iff (!rrst_n || !wrst_n)
	$past(wrst_n) |-> (wbin - (gray2bin(wq2_rgray))) >= (wbin - rbin)
);


property full_prop;
	@(posedge wclk) disable iff (!wrst_n)
	(count == DEPTH) |-> wfull
endproperty

property empty_prop;
	@(posedge rclk) disable iff (!rrst_n)
	(count == '0) |-> rempty
endproperty

a_occu_full: assert property (full_prop);

a_occu_empty: assert property (empty_prop);

// asm for atleast one read is requested in fifo
asm_read_is_req: assume property (
	@(posedge rclk) disable iff (!rrst_n)
	1 |-> s_eventually rinc
);

// full is never stuck (depends on asm_read_is_req)
a_full_not_stuck: assert property (
	@(posedge wclk) disable iff (!wrst_n || !rrst_n)
	wfull |-> s_eventually !wfull
);

// asm for atleast one write is requested in fifo
asm_write_is_req: assume property (
	@(posedge wclk) disable iff (!wrst_n)
	1 |-> s_eventually winc
);

// empty is never stuck (depends on asm_write_is_req)
a_empty_not_stuck: assert property (
	@(posedge rclk) disable iff (!wrst_n || !rrst_n)
	rempty |-> s_eventually !rempty
);

//-------------- COVERS -------------------
cov_full: cover property (full_prop);

cov_empty: cover property (empty_prop);

cov_empty_toggle: cover property (
	@(posedge rclk) disable iff (!rrst_n)
	rempty ##1 !rempty ##[1:$] rempty
);

cov_wr_when_full: cover property (
	@(posedge wclk) disable iff (!wrst_n)
	(wfull && winc)
);

cov_rd_when_empty: cover property (
	@(posedge rclk) disable iff (!rrst_n)
	(rempty && rinc)
);

cov_wr_rd_atonce: cover property (
	@(posedge wclk) disable iff (!wrst_n || !rrst_n)
	(!rempty && !wfull && winc && rinc)
);

cov_wr_lap_wrap: cover property (
	@(posedge wclk) disable iff (!wrst_n)
	wbin[ADDR_WIDTH] != $past(wbin[ADDR_WIDTH])
);

cov_wr_full_wrap: cover property (
	@(posedge wclk) disable iff (!wrst_n)
	(wbin == 1'b0) && ($past(wbin) == '1)
);

cov_rd_lap_wrap: cover property (
	@(posedge rclk) disable iff (!rrst_n)
	rbin[ADDR_WIDTH] != $past(rbin[ADDR_WIDTH])
);

cov_rd_full_wrap: cover property (
	@(posedge rclk) disable iff (!rrst_n)
	(rbin == 1'b0) && ($past(rbin) == '1)
);

cov_wrapped_but_not_empty: cover property (
	@(posedge wclk) disable iff (!wrst_n || !rrst_n)
	(wbin < rbin)
);


endmodule


bind async_fifo async_fifo_sva #(.DATA_WIDTH(DATA_WIDTH), .ADDR_WIDTH(ADDR_WIDTH)) inst (.*);
