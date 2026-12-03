# fv/run/sync_sweep.tcl -- batch sweep run, parameterised by env vars
#   DATA_WIDTH  (default 4)
#   DEPTH       (default 8)
#   PROVE_TIME  per-run proof time limit in seconds (default 900)
#   STRICT      1 = undetermined assertions also stop the sweep (default 0)
#
# Prints exactly one SWEEP_RESULT line; the Makefile keys off it:
#   SWEEP_RESULT: PASS | FAIL | UNDETERMINED | ERROR ...

proc env_or {name def} {
    if {[info exists ::env($name)] && $::env($name) ne ""} { return $::env($name) }
    return $def
}

set dw     [env_or DATA_WIDTH 4]
set dep    [env_or DEPTH      8]
set ptime  [env_or PROVE_TIME 900]
set strict [env_or STRICT     0]
set tag    "DATA_WIDTH=$dw DEPTH=$dep"

# "No properties matched the specified filters" noise from the status queries
catch {set_message -disable WPM042}

# ---------- setup (analyze/elaborate errors => ERROR, not FAIL) ----------
if {[catch {
    clear -all
    analyze -sv17 -f fv/filelist/sync_filelist.f
    elaborate -top sync_fifo -parameter DATA_WIDTH $dw -parameter DEPTH $dep \
              -create_related_covers {precondition witness}
    clock i_wr_clk
    reset -expression {!i_rstn}
} err]} {
    puts "SWEEP_RESULT: ERROR setup ($tag) : $err"
    exit
}

# ---------- prove ----------
if {[catch {prove -all -time_limit ${ptime}s} err]} {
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
