module async_fifo_data_checker #(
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
  input	 logic [DATA_WIDTH-1:0] rdata,
  input  logic                  rempty,
  input  logic [DATA_WIDTH-1:0] mem_head  // = mem[rbin[ADDR_WIDTH-1:0]]
);

logic track_pick;

logic [ADDR_WIDTH+1: 0] wr_cnt, rd_cnt, tracked_idx;
logic [DATA_WIDTH: 0] tracked_data;
logic tracked_valid;
logic tracked_done;


wire wr_acc = winc && !wfull;
wire rd_acc = rinc && !rempty;

always_ff @(posedge wclk or negedge wrst_n) begin
	if(!wrst_n) begin
		wr_cnt <= '0;
		tracked_data <= '0;
		tracked_valid <= '0;
	end else begin
		if (wr_acc)
			wr_cnt <= wr_cnt + 1'b1;

		if (wr_acc && track_pick && !tracked_valid) begin
			tracked_idx <= wr_cnt;
			tracked_data <= wdata;
			tracked_valid <= 1'b1;
		end
	end
end

wire tracked_hit = rd_acc && tracked_valid && !tracked_done && (rd_cnt == tracked_idx);

always_ff @(posedge rclk or negedge rrst_n) begin
	if (!rrst_n) begin
		rd_cnt <= '0;
		tracked_done <= '0;
	end else begin
	if (rd_acc)
		rd_cnt <= rd_cnt + 1'b1;
	
	if (tracked_hit)
		tracked_done <= 1'b1;
	
	end

end

property tracked_word_prop;
	@(posedge wclk) disable iff (!wrst_n)
		tracked_hit |-> (rdata == tracked_data) 
endproperty

a_tracked_word: assert property (tracked_word_prop);

a_rdata_match: assert property (
	@(posedge wclk) disable iff (!wrst_n)
	!rempty |-> (rdata == mem_head) 
);

cov_tracked_word: cover property (tracked_word_prop);


endmodule

bind async_fifo async_fifo_data_checker #(
	.DATA_WIDTH(DATA_WIDTH),
	.ADDR_WIDTH(ADDR_WIDTH)
) 
data_checker (
		.*,
		.mem_head(mem[rbin[ADDR_WIDTH-1:0]])
);
