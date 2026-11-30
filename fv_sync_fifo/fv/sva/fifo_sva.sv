module sync_fifo_sva #(parameter DATA_WIDTH = 64,
                   parameter DEPTH = 512)(
    
    input i_rstn,

    /* wr clk domain */
    input i_wr_clk,
    input i_wr_en,
    input [DATA_WIDTH-1: 0] i_wr_data,

    input o_full,
    input [$clog2(DEPTH): 0] wr_data_count,
    
    /* rd clk domain */
    // input i_rd_clk,
    input i_rd_en,
    
    input [DATA_WIDTH-1: 0] o_rd_data,
    input o_empty,
    input [$clog2(DEPTH): 0] rd_data_count,
    input [$clog2(DEPTH):0] count,
    input [$clog2(DEPTH)-1:0] wr_ptr, rd_ptr
);

default clocking cb @(posedge i_wr_clk); endclocking
default disable iff (!i_rstn);

// count can never exceed the DEPTH 
a_sf_cnt_01: assert property (count <= DEPTH);

// count on simultaneous read/write
a_sf_cnt_02: assert property (
	(i_wr_en && i_rd_en && !o_full && !o_empty) |=> $stable(count)
);

// count == DEPTH i.e. fifo o_full
a_sf_flg_01: assert property (o_full  == (count == DEPTH));

// count == 0 i.e fifo empty
a_sf_flg_02: assert property (o_empty == (count == 0));

// full and empty can never be high at same time
a_sf_flg_03: assert property (
	!(o_empty && o_full)
);

// SF-WR-01: a write while full never moves the write pointer
a_sf_wr_01: assert property (
  (i_wr_en && o_full) |=> $stable(wr_ptr)
);

// SF-WR-01: with no read, nothing else moves either
a_sf_wr_02: assert property (
  (i_wr_en && o_full && !i_rd_en) |=> ($stable(count) && $stable(rd_ptr))
);

// a read while empty changes no state
// read is ignored
a_sf_rd_01: assert property (
	(i_rd_en && o_empty) |=> ($stable(rd_ptr) && $stable(o_rd_data))
);

a_sf_rd_02: assert property (
  (i_rd_en && o_empty && !i_wr_en) |=> ($stable(count) && $stable(wr_ptr))
);

// read comparson assetion
// golden model of fifo

logic [DATA_WIDTH-1:0] ref_mem [0:DEPTH-1];
logic [$clog2(DEPTH)-1:0] ref_wp = 0, ref_rp = 0;
logic [$clog2(DEPTH):0] ref_cnt = 0;
logic                  exp_valid = 0;
logic [DATA_WIDTH-1:0] exp_data = 0;

wire ref_wr = i_wr_en && (ref_cnt != DEPTH);
wire ref_rd = i_rd_en && (ref_cnt != 0);

always_ff @(posedge i_wr_clk or negedge i_rstn) begin
	if (!i_rstn) begin
		ref_wp <= '0;
		ref_rp <= '0;
		ref_cnt <= '0;
		exp_data <= '0;
		exp_valid <= '0;
	end else begin
		exp_valid <= ref_rd;
		ref_cnt <= ref_cnt + ref_wr - ref_rd;
		
		// to load expected data
		if (ref_rd) begin
			exp_data <= ref_mem[ref_rp];
		end

		// updating pointers
		if (ref_rd) begin
			ref_rp <= (ref_rp == DEPTH-1)? '0: ref_rp + 1;	
		end
		if (ref_wr) begin
			ref_mem[ref_wp] <= i_wr_data;
			ref_wp <= (ref_wp == DEPTH-1)? '0: ref_wp + 1;
		end
	end
end

// Cross-checks: the DUT must agree with the reference model.
a_cnt_match: assert property (count == ref_cnt);
a_full:      assert property (o_full  == (ref_cnt == DEPTH));
a_empty:     assert property (o_empty == (ref_cnt == 0));

a_rd_data: assert property (exp_valid |-> (exp_data == o_rd_data));
a_rd_hold: assert property (o_rd_data == exp_data);

a_sf_ptr: assert property (((wr_ptr + DEPTH - rd_ptr) % DEPTH) == (count % DEPTH));

a_wr_ptr_limit: assert property (wr_ptr <= DEPTH-1);
a_rd_ptr_limit: assert property (rd_ptr <= DEPTH-1);

a_wr_ptr_wrap: assert property ((i_wr_en && !o_full && wr_ptr == DEPTH-1) |=> (wr_ptr == 0));
a_rd_ptr_wrap: assert property ((i_rd_en && !o_empty && rd_ptr == DEPTH-1) |=> (rd_ptr == 0));


a_sf_cnt: assert property (wr_data_count == rd_data_count);
endmodule


bind sync_fifo sync_fifo_sva #(.DATA_WIDTH(DATA_WIDTH), .DEPTH(DEPTH)) inst (.*);
