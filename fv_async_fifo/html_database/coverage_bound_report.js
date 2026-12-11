var treetable_rowstate = new Array();
var treetable_callbacks = new Array();

/**
 * Hides a table row by setting its display style to "none".
 * @param {string} rowId The ID of the row element to hide.
 */
function treetable_hideRow(rowId) {
    var el = document.getElementById(rowId);
    el.style.display = "none";
}

/**
 * Shows a table row by setting its display style to empty string.
 * @param {string} rowId The ID of the row element to show.
 */
function treetable_showRow(rowId) {
    var el = document.getElementById(rowId);
    el.style.display = "";
}

/**
 * Checks if a table row has child rows by looking for a child with ID pattern.
 * @param {string} rowId The ID of the parent row to check.
 * @return {boolean} True if the row has children, false otherwise.
 */
function treetable_hasChildren(rowId) {
    var res = document.getElementById(rowId + '_0');
    return (res != null);
}

/**
 * Gets all child row IDs for a given parent row.
 * Child rows follow the naming pattern: parentId_0, parentId_1, etc.
 * @param {string} rowId The ID of the parent row.
 * @return {Array<string>} Array of child row IDs.
 */
function treetable_getRowChildren(rowId) {
    var el = document.getElementById(rowId);
    var arr = new Array();
    var i = 0;
    while (true) {
        var childRowId = rowId + '_' + i;
        var childEl = document.getElementById(childRowId);
        if (childEl) {
            arr[i] = childRowId;
        } else {
            break;
        }
        i++;
    }
    return arr;
}

/**
 * Toggles the visibility of a row and all its children recursively.
 * @param {string} rowId The ID of the row to toggle.
 * @param {number|null} state The desired state: 1 for open, -1 for closed, null to toggle.
 * @param {number|null} force Whether to force the state change: 1 to force, null to respect current state.
 * @return {boolean} True if the row has children and was toggled, false otherwise.
 */
function treetable_toggleRow(rowId, state, force) {
    var rowChildren;
    var i;
    var row_state;
    // open or close all children rows depend on current state
    force = (force == null) ? 1 : force;
    if (state == null) {
        row_state = ((treetable_rowstate[rowId]) ? (treetable_rowstate[rowId]) : 1) * -1;
    } else {
        row_state = state;
    }
    rowChildren = treetable_getRowChildren(rowId);
    if (rowChildren.length == 0) return false;
    for (i = 0; i < rowChildren.length; i++) {
        if (row_state == -1) {
            treetable_hideRow(rowChildren[i]);
            treetable_toggleRow(rowChildren[i], row_state, -1);
        } else {
            if (force == 1 || treetable_rowstate[rowId] != -1) {
                treetable_showRow(rowChildren[i]);
                treetable_toggleRow(rowChildren[i], row_state, -1);
            }
        }
    }
    if (force == 1) {
        treetable_rowstate[rowId] = row_state;
        treetable_fireEventRowStateChanged(rowId, row_state);
    }
    return true;
}

/**
 * Fires the row state changed event by executing the registered callback.
 * @param {string} rowId The ID of the row whose state changed.
 * @param {number} state The new state: 1 for open, -1 for closed.
 */
function treetable_fireEventRowStateChanged(rowId, state) {
    if (treetable_callbacks['eventRowStateChanged']) {
        var callback = treetable_callbacks['eventRowStateChanged'] + "('" + rowId + "', " + state + ");";
        eval(callback);
    }
}

/**
 * Collapses all child rows in a table, hiding all non-root elements.
 * @param {string} tableId The ID of the table to collapse.
 * @return {boolean} Always returns true.
 */
function treetable_collapseAll(tableId) {
    var table = document.getElementById(tableId);
    var rowChildren = table.getElementsByTagName('tr');
    var i, index;
    for (i = 0; i < rowChildren.length; i++) {
        if (index = rowChildren[i].id.indexOf('_')) {
            // do not hide root elements
            if (index != rowChildren[i].id.lastIndexOf('_')) {
                rowChildren[i].style.display = 'none';
            }
            if (treetable_hasChildren(rowChildren[i].id)) {
                treetable_rowstate[rowChildren[i].id] = -1;
                treetable_fireEventRowStateChanged(rowChildren[i].id, -1);
            }
        }
    }
    return true;
}

/**
 * Expands all rows in a table, showing all child elements.
 * @param {string} tableId The ID of the table to expand.
 * @return {boolean} Always returns true.
 */
function treetable_expandAll(tableId) {
    var table = document.getElementById(tableId);
    var rowChildren = table.getElementsByTagName('tr');
    var i, index;
    for (i = 0; i < rowChildren.length; i++) {
        if (index = rowChildren[i].id.indexOf('_')) {
            rowChildren[i].style.display = '';
            if (treetable_hasChildren(rowChildren[i].id)) {
                treetable_rowstate[rowChildren[i].id] = 1;
                treetable_fireEventRowStateChanged(rowChildren[i].id, 1);
            }
        }
    }
    return true;
}

treetable_callbacks['eventRowStateChanged'] = 'treetable_eventRowChanged';

/**
 * Updates the expand/collapse icon for a row based on its state.
 * @param {string} rowId The ID of the row whose icon should be updated.
 * @param {number} state The row state: 1 for open (collapse icon), -1 for closed (expand icon).
 * @return {boolean} Always returns true.
 */
function treetable_eventRowChanged(rowId, state) {
    var img = document.getElementById(rowId).getElementsByTagName('td')[0].getElementsByTagName('img')[0];
    if (state == 1) {
        img.src = 'html_files/collapse_icon.png';
    } else {
        img.src = 'html_files/expand_icon.png';
    }
    return true;
}

/**
 * Navigates to the detailed coverage bound report page for a specific target.
 * @param {string} tId The target ID to pass as a URL parameter.
 */
var openBoundedPage = function(tId) {
    location.href = "html_files/coverage_bound_report_detailed.html?tId=" + tId;
};

// Database loading system for modular assertion files
var loadedAssertions = [];
var totalAssertions = 0;
var loadedCount = 0;
var currentRowIndex = 0;

/**
 * Populates the bounded coverage table using either single-file or database approach.
 * Checks for single-file data first (fallback), otherwise loads from the database.
 * @return {Promise<void>} Promise that resolves when table population is complete.
 */
async function populateBoundedTable() {
    try {
        // Check if we have single file data (fallback)
        if (typeof coverageReportData !== 'undefined' && coverageReportData && coverageReportData.assert_summary) {
            console.log('Using single-file coverage data (fallback mode)');
            generateBoundedTableRows(coverageReportData.assert_summary);
            return;
        }
        // Load database approach
        console.log('Loading assertion database...');
        await loadAssertionDatabase();
    } catch (error) {
        console.error('Error populating table:', error);
        showLoadingError();
    }
}

/**
 * Loads the assertion database by reading the index and loading files in chunks.
 * Processes files in chunks of 10 to prevent browser memory issues.
 * @return {Promise<void>} Promise that resolves when all assertions are loaded.
 */
async function loadAssertionDatabase() {
    try {
        // First, load the database index
        await loadDatabaseIndex();
        if (totalAssertions === 0) {
            console.log('No assertions found in database');
            showLoadingError('No assertion files found in database');
            return;
        }
        console.log(`Found ${totalAssertions} assertions in database. Loading in chunks...`);
        showLoadingProgress(0, totalAssertions);
        // Load assertions in chunks of 10
        const chunkSize = 10;
        const chunks = [];
        // Split the database index into chunks
        for (let i = 0; i < databaseIndex.length; i += chunkSize) {
            chunks.push(databaseIndex.slice(i, i + chunkSize));
        }
        // Load each chunk
        for (let i = 0; i < chunks.length; i++) {
            console.log(`Loading chunk ${i + 1}/${chunks.length} (${chunks[i].length} files)...`);
            await loadAssertionChunk(chunks[i]);
            // Small delay to prevent browser freeze
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        console.log(`Finished loading ${loadedCount} assertions`);
        hideLoadingProgress();
    } catch (error) {
        console.error('Error loading assertion database:', error);
        showLoadingError('Error loading assertion database: ' + error.message);
    }
}

/**
 * Loads the database index file that contains the list of all assertion files.
 * @return {Promise<void>} Promise that resolves when the index is loaded, or rejects on error.
 */
async function loadDatabaseIndex() {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'html_database/index.js';
        script.onload = () => {
            if (typeof databaseIndex !== 'undefined') {
                totalAssertions = databaseIndex.length;
                console.log(`Database index loaded: ${totalAssertions} assertion files`);
                resolve();
            } else {
                reject(new Error('Database index file is invalid'));
            }
        };
        script.onerror = () => reject(new Error('Failed to load database index'));
        document.head.appendChild(script);
    });
}

/**
 * Loads a chunk of assertion files in parallel.
 * After loading, attempts to trigger garbage collection if available.
 * @param {Array<string>} fileNames Array of assertion file names to load.
 * @return {Promise<void>} Promise that resolves when all files in the chunk are loaded.
 */
async function loadAssertionChunk(fileNames) {
    const promises = fileNames.map(fileName => loadSingleAssertion(fileName));
    await Promise.all(promises);
    // Force garbage collection hint after each chunk
    if (window.gc)
    {
        window.gc();
    }
}

/**
 * Loads a single assertion file dynamically and processes its data.
 * Removes the script element after processing to free memory.
 * @param {string} fileName The name of the assertion file to load.
 * @return {Promise<void>} Promise that resolves when the file is loaded and processed.
 */
function loadSingleAssertion(fileName) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `html_database/${fileName}`;
        script.onload = () => {
            // Process the loaded assertion immediately
            if (typeof coverageReportData !== 'undefined' && coverageReportData && coverageReportData.assert_summary) {
                // Create a local copy of the data to process
                const dataToProcess = coverageReportData;
                processLoadedAssertion(dataToProcess);
                loadedCount++;
                showLoadingProgress(loadedCount, totalAssertions);
                // Clear the global variable and all references before processing completes
                coverageReportData = undefined;
                delete window.coverageReportData;
            }
            // Remove the script element from DOM to free memory
            if (script.parentNode) {
                script.parentNode.removeChild(script);
            }
            resolve();
        };
        script.onerror = () => {
            console.warn(`Failed to load ${fileName}`);
            // Remove script element even on error
            if (script.parentNode) {
                script.parentNode.removeChild(script);
            }
            resolve(); // Don't reject, just skip this file
        };
        document.head.appendChild(script);
    });
}

/**
 * Processes a loaded assertion and adds its data to the table.
 * Extracts only the necessary data to minimize memory usage.
 * @param {Object} data The assertion data object containing assert_summary array.
 */
function processLoadedAssertion(data) {
    const table = document.getElementById('table1');
    if (!table || !data.assert_summary) return;
    // Process each assert summary
    for (let i = 0; i < data.assert_summary.length; i++) {
        const summary = data.assert_summary[i];
        const task = summary.task;
        const assertions = summary.assertions;
        // Process each assertion
        for (let j = 0; j < assertions.length; j++) {
            const assertion = assertions[j];
            // Extract only the data we need for the table row
            const rowData = {
                name: assertion.name,
                target_id: assertion.target_id,
                fpv_bound: assertion.fpv_bound,
                cis_in_coi: assertion.cis_in_coi,
                cis_in_bound: assertion.cis_in_bound,
                cis_covered_beyond_bound: assertion.cis_covered_beyond_bound,
                covered_cis_max_bound: assertion.covered_cis_max_bound,
                cis_undetermined: assertion.cis_undetermined,
                undetermined_cis_max_bound: assertion.undetermined_cis_max_bound
            };
            const row = createTableRowForAssertion(rowData, task, currentRowIndex);
            table.appendChild(row);
            currentRowIndex++;
        }
    }
}

/**
 * Creates a table row element for a single assertion.
 * Calculates bounded coverage percentage and creates all required cells.
 * @param {Object} assertion The assertion data object.
 * @param {string} task The task name for this assertion.
 * @param {number} rowIndex The index for this row (used in row ID).
 * @return {HTMLTableRowElement} The created table row element.
 */
function createTableRowForAssertion(assertion, task, rowIndex) {
    // Calculate bounded coverage percentage
    var boundedCoveragePercent = 0;
    if (assertion.cis_in_coi > 0) {
        boundedCoveragePercent = ((assertion.cis_in_bound / assertion.cis_in_coi) * 100).toFixed(2);
    }
    // Create table row
    var row = document.createElement('tr');
    row.id = 'table1_' + rowIndex;
    // Create cells
    var cells = [
        createAssertNameCell(assertion, task, assertion.target_id),
        createDataCell(boundedCoveragePercent),
        createDataCell(assertion.fpv_bound),
        createDataCell(assertion.cis_in_coi),
        createDataCell(assertion.cis_covered_beyond_bound),
        createDataCell(assertion.covered_cis_max_bound),
        createDataCell(assertion.cis_undetermined),
        createDataCell(assertion.undetermined_cis_max_bound)
    ];
    // Add cells to row
    for (var i = 0; i < cells.length; i++) {
        row.appendChild(cells[i]);
    }
    return row;
}

/**
 * Updates the loading progress indicator in the UI.
 * @param {number} loaded The number of assertions loaded so far.
 * @param {number} total The total number of assertions to load.
 */
function showLoadingProgress(loaded, total) {
    const percentage = total > 0 ? Math.round((loaded / total) * 100) : 0;
    console.log(`Loading progress: ${loaded}/${total} (${percentage}%)`);
    // Update progress in UI if progress element exists
    const progressElement = document.getElementById('loading-progress');
    if (progressElement) {
        progressElement.innerHTML = `Loading assertions: ${loaded}/${total} (${percentage}%)`;
        progressElement.style.display = 'block';
    }
}

/**
 * Hides the loading progress indicator.
 */
function hideLoadingProgress() {
    const progressElement = document.getElementById('loading-progress');
    if (progressElement) {
        progressElement.style.display = 'none';
    }
}

/**
 * Displays an error message in the table when loading fails.
 * @param {string=} message Optional custom error message. Uses default if not provided.
 */
function showLoadingError(message) {
    const defaultMessage = 'Error loading coverage data. Please ensure the database files are accessible.';
    const errorMessage = message || defaultMessage;
    console.error(errorMessage);
    const table = document.getElementById('table1');
    if (table) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 8;
        cell.innerHTML = `<div style="color: red; text-align: center; padding: 20px;">${errorMessage}</div>`;
        row.appendChild(cell);
        table.appendChild(row);
    }
    // Hide progress indicator
    hideLoadingProgress();
}

/**
 * Generates table rows from assertion summary data (fallback mode).
 * Used when single-file coverage data is available instead of database approach.
 * @param {Array<Object>} assertSummary Array of assertion summary objects.
 */
function generateBoundedTableRows(assertSummary) {
    var table = document.getElementById('table1');
    if (!table) return;
    var rowIndex = 0;
    for (var i = 0; i < assertSummary.length; i++) {
        var summary = assertSummary[i];
        var task = summary.task;
        var assertions = summary.assertions;
        for (var j = 0; j < assertions.length; j++) {
            var assertion = assertions[j];
            // Calculate bounded coverage percentage
            var boundedCoveragePercent = 0;
            if (assertion.cis_in_coi > 0) {
                boundedCoveragePercent = ((assertion.cis_in_bound / assertion.cis_in_coi) * 100).toFixed(2);
            }
            // Create table row
            var row = document.createElement('tr');
            row.id = 'table1_' + rowIndex;
            // Create cells
            var cells = [
                createAssertNameCell(assertion, task, assertion.target_id),
                createDataCell(boundedCoveragePercent),
                createDataCell(assertion.fpv_bound),
                createDataCell(assertion.cis_in_coi),
                createDataCell(assertion.cis_covered_beyond_bound),
                createDataCell(assertion.covered_cis_max_bound),
                createDataCell(assertion.cis_undetermined),
                createDataCell(assertion.undetermined_cis_max_bound)
            ];
            // Add cells to row
            for (var k = 0; k < cells.length; k++) {
                row.appendChild(cells[k]);
            }
            // Add row to table
            table.appendChild(row);
            rowIndex++;
        }
    }
}

/**
 * Escapes HTML special characters to prevent XSS attacks.
 * @param {string} text The text to escape.
 * @return {string} The escaped HTML string.
 */
function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Creates a table cell containing the assertion name as a clickable link.
 * The link navigates to the detailed coverage report for this assertion.
 * @param {Object} assertion The assertion data object containing the name.
 * @param {string} task The task name for this assertion.
 * @param {number|string} targetId The target ID used in the navigation URL.
 * @return {HTMLTableCellElement} The created table cell element.
 */
function createAssertNameCell(assertion, task, targetId) {
    var cell = document.createElement('td');
    // Escape HTML characters in task and assertion names for display
    var escapedTask = escapeHtml(task);
    var escapedAssertionName = escapeHtml(assertion.name);
    cell.innerHTML = '&nbsp;<a href="#" title="Click to view Cover Items" onclick="javascript:openBoundedPage(\'' + 
                     targetId + '_' + task + '&AssertName=' + assertion.name + '\');">' + 
                     escapedTask + '::' + escapedAssertionName + '</a>';
    return cell;
}

/**
 * Creates a table cell element with text content.
 * @param {string|number} data The data to display in the cell.
 * @return {HTMLTableCellElement} The created table cell element.
 */
function createDataCell(data) {
    var cell = document.createElement('td');
    cell.textContent = data;
    return cell;
}