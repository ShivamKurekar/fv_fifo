clear -all

analyze -sv17 -f fv/filelist/sync_filelist.f

elaborate -top sync_fifo -parameter DATA_WIDTH 4 -parameter DEPTH 8 -create_related_covers {precondition witness}

clock i_wr_clk

reset -expression {!i_rstn}
