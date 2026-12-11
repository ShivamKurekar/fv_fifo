# async_fifo/Makefile -- run from the repo root

JG        ?= jg
JG_FLAGS  ?= -allow_unsupported_OS

TCL_DIR   := fv/run
RES_DIR   := results
SWEEP_DIR := $(RES_DIR)/sweep

# ---- sweep knobs (override on the command line) ----
DW_MIN    ?= 1
DW_MAX    ?= 63
DW_STEP   ?= 1
AW_MIN    ?= 2
AW_MAX    ?= 9
AW_STEP   ?= 1
# lists override MIN/MAX/STEP, e.g. DW_LIST="1 8 63" AW_LIST="2 3 4"
DW_LIST   ?=
AW_LIST   ?=
# 1 = keep per-run dirs of passing runs
KEEP_PASS ?= 0
# 1 = log elaboration/tool errors and continue instead of stopping
SKIP_ERR  ?= 0

SHELL       := /bin/bash
.SHELLFLAGS := -o pipefail -c

.PHONY: rstn async sweep clean

# ---------------- interactive (GUI stays on) ----------------
rstn: fv/filelist/rstn_filelist.f
	@mkdir -p $(RES_DIR)/$@
	OUT_DIR=$(RES_DIR)/$@ \
	$(JG) $(JG_FLAGS) -proj $(RES_DIR)/$@/jgproject $(TCL_DIR)/rstn.tcl \
	    2>&1 | tee $(RES_DIR)/$@/run.log

async: fv/filelist/async_filelist.f
	@mkdir -p $(RES_DIR)/$@
	N=$(N) OUT_DIR=$(RES_DIR)/$@ \
	$(JG) $(JG_FLAGS) -proj $(RES_DIR)/$@/jgproject $(TCL_DIR)/async.tcl \
	    2>&1 | tee $(RES_DIR)/$@/run.log

# ---------------- batch sweep (no GUI, logs on terminal) ----------------
sweep: fv/filelist/async_filelist.f
	@mkdir -p $(SWEEP_DIR)
	@n=0; skipped=0; t0=$$(date +%s); \
	for dw in $(if $(DW_LIST),$(DW_LIST),$$(seq $(DW_MIN) $(DW_STEP) $(DW_MAX))); do \
	  for aw in $(if $(AW_LIST),$(AW_LIST),$$(seq $(AW_MIN) $(AW_STEP) $(AW_MAX))); do \
	    tag=dw$${dw}_aw$${aw}; run=$(SWEEP_DIR)/$$tag; \
	    cfg="DATA_WIDTH=$$dw ADDR_WIDTH=$$aw"; \
	    rm -rf $$run; mkdir -p $$run; \
	    echo "=============== SWEEP: $$cfg ==============="; \
	    DATA_WIDTH=$$dw ADDR_WIDTH=$$aw OUT_DIR=$$run \
	      $(JG) $(JG_FLAGS) -batch -proj $$run/jgproject $(TCL_DIR)/async_sweep.tcl \
	      2>&1 | tee $$run/run.log; \
	    res=$$(grep -h '^SWEEP_RESULT:' $$run/run.log | tail -1); \
	    n=$$((n+1)); \
	    case "$$res" in \
	      "SWEEP_RESULT: PASS"*) \
	        echo "[sweep] #$$n PASS  $$cfg"; \
	        [ "$(KEEP_PASS)" = "1" ] || rm -rf $$run ;; \
	      "SWEEP_RESULT: FAIL"*) \
	        echo ""; \
	        echo "########################################################"; \
	        echo "# ASSERTION FAILED -- sweep stopped"; \
	        echo "#   DATA_WIDTH = $$dw"; \
	        echo "#   ADDR_WIDTH = $$aw  (depth $$((1 << aw)))"; \
	        grep -h '^SWEEP_FAILED_ASSERTS:' $$run/run.log | sed 's/^/#   /'; \
	        echo "#   log: $$run/run.log   (project: $$run/jgproject)"; \
	        echo "########################################################"; \
	        exit 1 ;; \
	      "SWEEP_RESULT: UNDETERMINED"*) \
	        echo ""; \
	        echo "??? UNDETERMINED at $$cfg -- sweep stopped"; \
	        grep -h '^SWEEP_UNDET_ASSERTS:' $$run/run.log; \
	        echo "??? log: $$run/run.log"; \
	        exit 3 ;; \
	      *) \
	        echo ""; \
	        echo "!!! ERROR (elab/tool/no result) at $$cfg"; \
	        echo "!!! $$res   log: $$run/run.log"; \
	        if [ "$(SKIP_ERR)" = "1" ]; then skipped=$$((skipped+1)); else exit 2; fi ;; \
	    esac; \
	  done; \
	done; \
	echo ""; \
	echo "[sweep] DONE: $$n runs, no assertion failures, $$skipped skipped (errors), $$(( $$(date +%s)-t0 ))s elapsed"

clean:
	rm -rf $(RES_DIR) jgproject jgproject_* *.log
