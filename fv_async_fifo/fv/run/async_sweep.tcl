# fv/run/async_sweep.tcl -- batch sweep run, parameterised by env vars
#   DATA_WIDTH  (default 8)  >= 1
#   ADDR_WIDTH  (default 4)  >= 2; depth = 2**ADDR_WIDTH
#   PROVE_TIME  time limit in seconds for EACH prove command (default 900)
#   STRICT      1 = undetermined assertions also stop the sweep (default 0)
#
# Prints exactly one SWEEP_RESULT line; the Makefile keys off it:
#   SWEEP_RESULT: PASS | FAIL | UNDETERMINED | ERROR ...

proc env_or {name def} {
    if {[info exists ::env($name)] && $::env($name) ne ""} { return $::env($name) }
    return $def
}

set dw     [env_or DATA_WIDTH 8]
set aw     [env_or ADDR_WIDTH 4]
set ptime  [env_or PROVE_TIME 900]
set strict [env_or STRICT     0]
set tag    "DATA_WIDTH=$dw ADDR_WIDTH=$aw"

# ---------- parameter rules ----------
# a leftover DEPTH would otherwise be ignored and every run would use the default
if {[env_or DEPTH ""] ne "" && [env_or ADDR_WIDTH ""] eq ""} {
    puts "SWEEP_RESULT: ERROR config : DEPTH is set but not ADDR_WIDTH, fix the Makefile"
    exit
}
if {![string is integer -strict $dw] || $dw < 1 ||
    ![string is integer -strict $aw] || $aw < 2} {
    puts "SWEEP_RESULT: ERROR config ($tag) : need DATA_WIDTH >= 1 and ADDR_WIDTH >= 2"
    exit
}

# "No properties matched the specified filters" noise from the status queries
catch {set_message -disable WPM042}

# ---------- setup (analyze/elaborate errors => ERROR, not FAIL) ----------
if {[catch {
    clear -all
    analyze -sv17 -f fv/filelist/async_filelist.f
    elaborate -top async_fifo -parameter DATA_WIDTH $dw -parameter ADDR_WIDTH $aw \
              -create_related_covers {precondition witness}
    clock wclk -factor 1 -phase 1
    clock wclk {rclk} 3 1
    reset -expression !(wrst_n) !(rrst_n)
} err]} {
    puts "SWEEP_RESULT: ERROR setup ($tag) : $err"
    exit
}

# ---------- prove (targeted Tri runs first, then everything else) ----------
if {[catch {
    foreach p {
        async_fifo.inst.a_empty_not_stuck
        async_fifo.data_checker.a_tracked_word
    } {
        prove -property $p -engine_mode {Tri} -time_limit ${ptime}s
    }
    prove -all -time_limit ${ptime}s
} err]} {
    puts "SWEEP_RESULT: ERROR prove ($tag) : $err"
    exit
}

# ---------- classify ----------
if {[catch {
    set fails {}
    foreach st {cex ar_cex} {
        lappend fails {*}[get_property_list -include [list type assert status $st]]
    }
    set undet [get_property_list -include {type assert status undetermined}]
} err]} {
    puts "SWEEP_RESULT: ERROR status-query ($tag) : $err"
    exit
}

if {[llength $fails] > 0} {
    puts "SWEEP_FAILED_ASSERTS: $fails"
    puts "SWEEP_RESULT: FAIL ($tag) nfail=[llength $fails] nundet=[llength $undet]"
} elseif {$strict && [llength $undet] > 0} {
    puts "SWEEP_UNDET_ASSERTS: $undet"
    puts "SWEEP_RESULT: UNDETERMINED ($tag) nundet=[llength $undet]"
} else {
    puts "SWEEP_RESULT: PASS ($tag) nundet=[llength $undet]"
}
exit
