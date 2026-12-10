clear -all

analyze -sv17 -f fv/filelist/rstn_filelist.f

elaborate -top async_fifo -parameter DATA_WIDTH 8 -parameter ADDR_WIDTH 8 -create_related_covers {precondition witness}

clock wclk -factor 1 -phase 1
clock wclk {rclk} 3 1

reset -none

prove -all


