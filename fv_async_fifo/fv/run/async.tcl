clear -all

analyze -sv17 -f fv/filelist/async_filelist.f

check_cov -init -type all -mode all

elaborate -top async_fifo -parameter DATA_WIDTH 4 -parameter ADDR_WIDTH 2 -create_related_covers {precondition witness}

clock wclk -factor 1 -phase 1
clock wclk {rclk} 3 1
reset -expression !(wrst_n) !(rrst_n);

prove -property {async_fifo.inst.a_empty_not_stuck} -engine_mode {Tri}
prove -property {async_fifo.data_checker.a_tracked_word} -engine_mode {Tri}
prove -all

check_cov -measure -type {coi stimuli proof bound}

check_cov -report -task {<embedded>}


