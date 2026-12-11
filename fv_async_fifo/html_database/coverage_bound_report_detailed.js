/**
 * Calculates the vertical position of an element relative to the document.
 * @param {Element} element The DOM element to calculate position for.
 * @return {number} The vertical position in pixels.
 */
function getPosition(element)
{
    var yPosition = 0;
    while(element)
    {
        yPosition += (element.offsetTop - element.scrollTop + element.clientTop);
        element = element.offsetParent;
    }
    return yPosition;
}

/**
 * Retrieves the current cover item data from the global window object.
 * @param {string} tId The target ID (unused, kept for API compatibility).
 * @return {Object} The current cover item data object containing in_coi, in_bound,
 *     out_bound, excluded, undetermined, and unprocessed arrays.
 */
function getCIList(tId)
{
  return window.currentCIData;
}

/**
 * Loads an assertion file dynamically and populates the table with coverage data.
 * Extracts cover item information from the loaded assertion file and stores it
 * globally for use by other functions.
 * @param {string} tId The target ID used to construct the assertion file path.
 * @param {string} task The task name for the assertion.
 * @param {Function=} callback Optional callback function to execute after data is loaded.
 */
function loadAssertionFileAndPopulate(tId, task, callback) {
  // Only decode tId if needed (task/globalTaskName is already decoded in onload)
  var decodedTId = decodeURIComponent(tId);
  console.log('Original tId:', tId);
  console.log('Decoded tId:', decodedTId);
  console.log('Task (already decoded):', task);
  // Construct the assertion file path
  var assertionFileName = '../html_database/assertion_' + tId + '.js';
  console.log('Loading assertion file:', assertionFileName);
  // Dynamically load the specific assertion file
  var script = document.createElement('script');
  script.src = assertionFileName;
  script.onload = function() {
    console.log('Successfully loaded assertion file:', assertionFileName);
    try {
      // After loading, coverageReportData should contain our specific assertion
      if (typeof coverageReportData !== 'undefined' && coverageReportData && coverageReportData.assert_summary) {
        // Find the assertion data in the loaded file
        var assertionData = coverageReportData.assert_summary[0].assertions[0];
        if (assertionData && assertionData.detailed) {
          var detailed = assertionData.detailed;
          // Create the result object with vectors
          var result = {};
          result.in_coi = (detailed.cis_in_bound || [])
            .concat(detailed.cis_covered_beyond_bound || [])
            .concat(detailed.cis_excluded || [])
            .concat(detailed.cis_undetermined || [])
            .concat(detailed.cis_unprocessed || []).join(',');
          result.in_bound = (detailed.cis_in_bound || []).join(',');
          result.out_bound = (detailed.cis_covered_beyond_bound || []).join(',');
          result.excluded = (detailed.cis_excluded || []).join(',');
          result.undetermined = (detailed.cis_undetermined || []).join(',');
          result.unprocessed = (detailed.cis_unprocessed || []).join(',');
          console.log('Extracted CI list from assertion file:', result);
          // Now populate the table with this data
          window.currentCIData = result; // Store globally for other functions to use
          // Store original in_coi data for filter restoration
          originalInCoiData = result.in_coi;
          changeTableIdAndColGroup(task);
          // Call the callback if provided (for functions that need to wait for data)
          if (callback && typeof callback === 'function') {
            console.log('Calling callback after data loaded');
            callback();
          }
        } else {
          console.error('No detailed data found in assertion file:', assertionFileName);
          if (callback) callback(); // Call callback even on error
        }
      } else {
        console.error('No coverageReportData found after loading:', assertionFileName);
        if (callback) callback(); // Call callback even on error
      }
    } catch (error) {
      console.error('Error processing loaded assertion file:', error);
      if (callback) callback(); // Call callback even on error
    }
  };

  script.onerror = function() {
    console.error('Failed to load assertion file:', assertionFileName);
    if (callback) callback(); // Call callback even on error
  };

  // Add script to head to trigger loading
  document.head.appendChild(script);
}

/**
 * Changes the generic table ID to the task name and sets up column groups.
 * Creates a sentinel row for infinite scrolling functionality.
 * @param {string} taskName The task name to use as the new table ID.
 */
function changeTableIdAndColGroup(taskName) {
  if (window.currentCIData) {
    var genericTable = document.getElementById('generic_table');
    if (genericTable) {
      // Include colgroup to preserve table column widths, then add rows
      var colgroupHTML = '<colgroup>' +
        '<col width="0" />' +
        '<col width="110" />' +
        '<col width="370" />' +
        '<col width="190" />' +
        '<col width="500" />' +
        '<col width="110" />' +
        '<col width="460" />' +
        '<col width="140" />' +
        '<col width="100" />' +
        '<col width="130" />' +
        '<col width="100" />' +
        '<col width="100" />' +
        '<col width="100" />' +
        '</colgroup>';
      genericTable.innerHTML = colgroupHTML;
      genericTable.id = taskName;
      console.log('Table populated successfully');
    }
  }
  // Create a sentinel row
  const rowHeight = 100; // Adjust based on your row height
  const sentinel = document.createElement("tr");
  sentinel.id = "sentinel";
  sentinel.innerHTML = `<td colspan="13" style="height: ${rowHeight}px;"></td>`;
  genericTable.appendChild(sentinel);
}

/**
 * Resets the visibility of filter description elements to their default state.
 * Hides the main filter description and shows all individual status descriptions.
 */
function clearHiddenButtons()
{
  document.getElementById("hidden").style.display = 'none';
  document.getElementById("hidden1").style.display = '';
  document.getElementById("hidden2").style.display = '';
  document.getElementById("hidden3").style.display = '';
  document.getElementById("hidden4").style.display = '';
  document.getElementById("hidden5").style.display = '';
}

/**
 * Removes the 'activeclass' CSS class from all buttons in the document.
 * Used to reset button states when filters are cleared or changed.
 */
function clearButtons()
{
  var btns = document.getElementsByTagName('button');
  for (i = 0; i< btns.length; i++) {
    if (btns[i].classList.contains('activeclass'))
      btns[i].classList.remove('activeclass');
  }
}

var allReportState = ['all','all','all'];
var allNewMetricReportState = ['all','all','all'];
var excludeState = 'all';
var tIdValue = location.search.split('tId=').length > 1 ? location.search.split('tId=')[1].split(/_(.+)/)[0] : '';
var globalTaskName;
// Store original in_coi data for filter restoration
var originalInCoiData = null;

/**
 * Clears all filter states and shows all table rows.
 * Resets both report state arrays and exclude state, then displays all rows
 * in tables matching the tableId from the URL.
 */
function clearFilters()
{
  allReportState[0] = 'all';
  allReportState[1] = 'all';
  allReportState[2] = 'all';
  allNewMetricReportState[0] = 'all';
  allNewMetricReportState[1] = 'all';
  allNewMetricReportState[2] = 'all';
  excludeState = 'all';
  clearButtons();
  var tableId = location.search.split('Key=')[1] ? location.search.split('Key=')[1] : 'empty';
  var tables = document.getElementsByTagName('table');
  for (t = 0; t < tables.length; t++) {
    if (tables[t].id.indexOf(tableId) == 0) {
      rowChildren = tables[t].getElementsByTagName('tr');
      for (i = 0; i < rowChildren.length; i++) {
        rowChildren[i].style.display = '';
      }
    }
  }
}

/**
 * Clears bounded coverage filters and restores the original data set.
 * Resets button states, restores the original in_coi data, and reinitializes
 * the table with all cover items.
 */
function clearBoundedFilters()
{
  clearHiddenButtons();
  clearButtons();
  
  // Restore original in_coi data
  if (originalInCoiData) {
    window.currentCIData.in_coi = originalInCoiData;
  }
  
  // Clear table and reinitialize with original data
  reinitializeTableWithFilteredData();
}

/**
 * Updates UI elements to reflect a single status filter selection.
 * Sets button active state and updates filter description text.
 * @param {string} status The status to filter by: 'in', 'out', 'undet', or 'exclude'.
 */
function pressOneButton(status)
{
  clearHiddenButtons();
  clearButtons();
  document.getElementById("hidden").style.display = '';
  document.getElementById("hidden1").style.display = 'none';
  document.getElementById("hidden2").style.display = 'none';
  document.getElementById("hidden3").style.display = 'none';
  document.getElementById("hidden4").style.display = 'none';
  document.getElementById("hidden5").style.display = '';
  switch(status) {
    case 'in':
      document.getElementById("greenonly").className += ' activeclass';
      document.getElementById("hidef1").innerHTML = "*Confirmed";
      document.getElementById("hidef2").innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;- Items covered within the proof bound";
      break;
    case 'out':
      document.getElementById("redonly").className += ' activeclass';
      document.getElementById("hidef1").innerHTML = "*Unconfirmed";
      document.getElementById("hidef2").innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;- Items not covered within the proof bound";
      break;
    case 'undet':
      document.getElementById("undetonly").className += ' activeclass';
      document.getElementById("hidef1").innerHTML = "*Undetermined";
      document.getElementById("hidef2").innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;- Items not determined regardless of proof bound";
      break;
    case 'exclude':
      document.getElementById("exclonly").className += ' activeclass';
      document.getElementById("hidef1").innerHTML = "*Excluded";
      document.getElementById("hidef2").innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;- Items excluded regardless of proof bound";
      break;
    default:
      break;
  }
}

/**
 * Updates UI elements for new metric bounded status filter selection.
 * Sets button active state and updates filter description text for bounded coverage.
 * @param {string} status The status to filter by: 'in', 'out', 'undet', 'unproc', or 'exclude'.
 */
function pressNewMetricOneButton(status)
{
  clearHiddenButtons();
  clearButtons();
  document.getElementById("hidden").style.display = '';
  document.getElementById("hidden1").style.display = 'none';
  document.getElementById("hidden2").style.display = 'none';
  document.getElementById("hidden3").style.display = 'none';
  document.getElementById("hidden4").style.display = 'none';
  document.getElementById("hidden5").style.display = 'none';
  switch(status) {
    case 'in':
      document.getElementById("greenonly").className += ' activeclass';
      document.getElementById("hidef1").innerHTML = "*In Bound";
      document.getElementById("hidef2").innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;- Items covered within the proof bound";
      break;
    case 'out':
      document.getElementById("redonly").className += ' activeclass';
      document.getElementById("hidef1").innerHTML = "*Covered Beyond Bound";
      document.getElementById("hidef2").innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;- Items not covered within the proof bound";
      break;
    case 'undet':
      document.getElementById("undetonly").className += ' activeclass';
      document.getElementById("hidef1").innerHTML = "*Undetermined";
      document.getElementById("hidef2").innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;- Items not determined regardless of proof bound";
      break;
    case 'unproc':
      document.getElementById("undetonly").className += ' activeclass';
      document.getElementById("hidef1").innerHTML = "*Unprocessed";
      document.getElementById("hidef2").innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;- Items not processed regardless of proof bound";
      break;
    case 'exclude':
      document.getElementById("exclonly").className += ' activeclass';
      document.getElementById("hidef1").innerHTML = "*Excluded";
      document.getElementById("hidef2").innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;- Items excluded regardless of proof bound";
      break;
    default:
      break;
  }
}

/**
 * Shows table rows that match a specific status in a given column, hiding all others.
 * @param {number} col The column index to check for the status.
 * @param {string} status The status value to match ('in', 'out', 'undet', 'exclude').
 */
function showTableRowsByStatusExclusive(col, status)
{
  pressOneButton(status);
  var tableId = location.search.split('Key=')[1] ? location.search.split('Key=')[1] : 'empty';
  var tables = document.getElementsByTagName('table');
  for (t = 0; t < tables.length; t++) {
    if (tables[t].id.indexOf(tableId) == 0) {
      rowChildren = tables[t].getElementsByTagName('tr');
      for (i = 0; i < rowChildren.length; i++) {
        if (rowChildren[i].cells[col].className == status) {
          rowChildren[i].style.display = '';
        }
        else {
          rowChildren[i].style.display = 'none';
        }
      }
    }
  }
}

/**
 * Shows table rows by bounded status, filtering based on cover items in COI.
 * Only shows rows where the cover item ID is in the COI list and matches the status.
 * @param {number} col The column index containing the status class.
 * @param {string} status The status value to match ('in', 'out', 'undet', 'exclude').
 */
function showTableRowsByBoundedStatus(col, status)
{
  pressOneButton(status);
  let coiArray = getCIList(tIdValue).in_coi;
  coiArray = coiArray.split(',');
  var table = document.getElementById(globalTaskName);
  rowChildren = table.getElementsByTagName('tr');
  for (i = 0; i < rowChildren.length; i++) {
    var rowcid = rowChildren[i].cells[5].innerHTML;
    if (coiArray.includes(rowcid)){
      if (rowChildren[i].cells[col].className == status) {
        rowChildren[i].style.display = '';
      }
      else {
        rowChildren[i].style.display = 'none';
      }
    }
    else {
      rowChildren[i].style.display = 'none';
    }
  }
}

/**
 * Clears the table and reinitializes it with filtered data.
 * Removes all rows except the sentinel, resets infinite scroll state,
 * and regenerates the table with the current filtered data set.
 */
function reinitializeTableWithFilteredData() {
  const table = document.getElementById(globalTaskName);
  if (!table) return;
  
  // Remove all rows except the sentinel
  const rows = table.getElementsByTagName('tr');
  const rowsToRemove = [];
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].id !== 'sentinel') {
      rowsToRemove.push(rows[i]);
    }
  }
  rowsToRemove.forEach(row => row.remove());
  
  // Reset infinite scroll state
  window.startIndex = 0;
  window.endIndex = 0;
  
  // Re-initialize table generation with filtered data
  generateTableRows(globalTaskName);
  
  // Re-observe the sentinel if observer exists
  if (window.observer) {
    const sentinel = document.getElementById("sentinel");
    if (sentinel) {
      window.observer.unobserve(sentinel);
      window.observer.observe(sentinel);
    }
  }
}

/**
 * Filters and displays table rows based on bounded status by updating the data source.
 * Instead of hiding rows, this function filters the underlying in_coi data and
 * reinitializes the table, ensuring infinite scroll works correctly with filters.
 * @param {number} col The column index (unused, kept for API compatibility).
 * @param {string} status The status to filter by: 'in', 'out', 'undet', 'unproc', or 'exclude'.
 */
function showNewMetricTableRowsByBoundedStatus(col, status)
{
  pressNewMetricOneButton(status);
  
  // Get the appropriate filtered cover item IDs based on status
  let filteredCoiArray = [];
  const ciData = getCIList(tIdValue);
  
  switch(status) {
    case 'in':
      filteredCoiArray = ciData.in_bound ? ciData.in_bound.split(',').filter(id => id.trim() !== '') : [];
      break;
    case 'out':
      filteredCoiArray = ciData.out_bound ? ciData.out_bound.split(',').filter(id => id.trim() !== '') : [];
      break;
    case 'undet':
      filteredCoiArray = ciData.undetermined ? ciData.undetermined.split(',').filter(id => id.trim() !== '') : [];
      break;
    case 'unproc':
      filteredCoiArray = ciData.unprocessed ? ciData.unprocessed.split(',').filter(id => id.trim() !== '') : [];
      break;
    case 'exclude':
      filteredCoiArray = ciData.excluded ? ciData.excluded.split(',').filter(id => id.trim() !== '') : [];
      break;
    default:
      // If status is 'all' or unknown, use original in_coi
      filteredCoiArray = originalInCoiData ? originalInCoiData.split(',').filter(id => id.trim() !== '') : [];
      break;
  }
  
  // Update the in_coi data with filtered items
  window.currentCIData.in_coi = filteredCoiArray.join(',');
  
  // Clear table and reinitialize with filtered data
  reinitializeTableWithFilteredData();
}

/**
 * Updates button active states based on the current allReportState array.
 * Applies the 'activeclass' CSS class to buttons corresponding to active filter states.
 */
function pressClickedButtons()
{
  clearButtons();
  switch(allReportState[0]) {
    case 'in':
      document.getElementById("reach").className += ' activeclass';
      break;
    case 'out':
      document.getElementById("unreach").className += ' activeclass';
      break;
    case 'undet':
      document.getElementById("undeter").className += ' activeclass';
      break;
    default:
      break;
  }
  switch(allReportState[1]) {
    case 'in':
      document.getElementById("incoi").className += ' activeclass';
      break;
    case 'out':
      document.getElementById("outcoi").className += ' activeclass';
      break;
    default:
      break;
  }
  switch(allReportState[2]) {
    case 'in':
      document.getElementById("inpc").className += ' activeclass';
      break;
    case 'out':
      document.getElementById("outpc").className += ' activeclass';
      break;
    default:
      break;
  }
}

/**
 * Shows table rows that match multiple filter criteria stored in allReportState.
 * Updates the filter state and displays rows matching all active filters.
 * @param {number} col The column index (1-based) to update in allReportState.
 * @param {string} status The status value to set: 'in', 'out', 'undet', or 'all'.
 */
function showTableRowsByStatus(col, status)
{
  allReportState[col-1] = status;
  pressClickedButtons();
  var tableId = location.search.split('Key=')[1] ? location.search.split('Key=')[1] : 'empty';
  var tables = document.getElementsByTagName('table');
  for (t = 0; t < tables.length; t++) {
    if (tables[t].id.indexOf(tableId) == 0) {
      rowChildren = tables[t].getElementsByTagName('tr');
      for (i = 0; i < rowChildren.length; i++) {
        if ((rowChildren[i].cells[1].className == allReportState[0] || allReportState[0] == 'all')
              && (rowChildren[i].cells[2].className == allReportState[1] || allReportState[1] == 'all')
              && (rowChildren[i].cells[3].className == allReportState[2] || allReportState[2] == 'all')) {
          rowChildren[i].style.display = '';
        }
        else {
          rowChildren[i].style.display = 'none';
        }
      }
    }
  }
}

/**
 * Updates button active states based on new metric report state arrays.
 * Applies the 'activeclass' CSS class to buttons corresponding to active
 * filter states in allNewMetricReportState and excludeState.
 */
function pressNewMetricClickedButtons()
{
  clearButtons();
  switch(allNewMetricReportState[0]) {
    case 'nmgreen':
      document.getElementById("fcover").className += ' activeclass';
      break;
    case 'nmyellow':
      document.getElementById("fundet").className += ' activeclass';
      break;
    case 'nmred':
      document.getElementById("funr").className += ' activeclass';
      break;
    case 'nmblack':
      document.getElementById("fdead").className += ' activeclass';
      break;
    case 'nmgrey':
      document.getElementById("funprocsd").className += ' activeclass';
      break;
    default:
      break;
  }
  switch(allNewMetricReportState[1]) {
    case 'nmgreen':
      document.getElementById("scover").className += ' activeclass';
      break;
    case 'nmyellow':
      document.getElementById("sundet").className += ' activeclass';
      break;
    case 'nmred':
      document.getElementById("sunr").className += ' activeclass';
      break;
    case 'nmblack':
      document.getElementById("sdead").className += ' activeclass';
      break;
    case 'nmgrey':
      document.getElementById("sunprocsd").className += ' activeclass';
      break;
    default:
      break;
  }
  switch(allNewMetricReportState[2]) {
    case 'nmgreen':
      document.getElementById("ccover").className += ' activeclass';
      break;
    case 'nmyellow':
      document.getElementById("cundet").className += ' activeclass';
      break;
    case 'nmred':
      document.getElementById("cunr").className += ' activeclass';
      break;
    case 'nmgrey':
      document.getElementById("cunprocsd").className += ' activeclass';
      break;
    default:
      break;
  }
  switch(excludeState) {
    case 'extrue':
      document.getElementById("fscexc").className += ' activeclass';
      break;
    case 'exfalse':
      document.getElementById("fscnonexc").className += ' activeclass';
      break;
    default:
      break;
  }
}

/**
 * Shows table rows based on new metric status filters and exclusion state.
 * Filters rows based on allNewMetricReportState array and excludeState.
 * @param {string} status The exclusion status: 'extrue', 'exfalse', or 'all'.
 */
function showNewMetricTableRowsByStatusExclusive(status)
{
  excludeState = status;
  pressNewMetricClickedButtons();
  var tableId = location.search.split('Key=')[1] ? location.search.split('Key=')[1] : 'empty';
  var tables = document.getElementsByTagName('table');
  for (t = 0; t < tables.length; t++) {
    if (tables[t].id.indexOf(tableId) == 0) {
      rowChildren = tables[t].getElementsByTagName('tr');
      for (i = 0; i < rowChildren.length; i++) {
        if ((rowChildren[i].cells[0].className == allNewMetricReportState[0] || allNewMetricReportState[0] == 'all')
              && (rowChildren[i].cells[1].className == allNewMetricReportState[1] || allNewMetricReportState[1] == 'all')
              && (rowChildren[i].cells[2].className == allNewMetricReportState[2] || allNewMetricReportState[2] == 'all')
              && (rowChildren[i].cells[14].className == excludeState || excludeState == 'all')) {
          rowChildren[i].style.display = '';
        }
        else {
          rowChildren[i].style.display = 'none';
        }
      }
    }
  }
}

/**
 * Shows table rows based on new metric status filters with multiple criteria.
 * Updates the filter state for a specific column and displays matching rows.
 * @param {number} col The column index (1-based) to update in allNewMetricReportState.
 * @param {string} status The status value to set: 'nmgreen', 'nmyellow', 'nmred', 'nmblack', 'nmgrey', or 'all'.
 */
function showNewMetricTableRowsByStatus(col, status)
{
  allNewMetricReportState[col-1] = status;
  pressNewMetricClickedButtons();
  var tableId = location.search.split('Key=')[1] ? location.search.split('Key=')[1] : 'empty';
  var tables = document.getElementsByTagName('table');
  for (t = 0; t < tables.length; t++) {
    if (tables[t].id.indexOf(tableId) == 0) {
      rowChildren = tables[t].getElementsByTagName('tr');
      for (i = 0; i < rowChildren.length; i++) {
        if ((rowChildren[i].cells[0].className == allNewMetricReportState[0] || allNewMetricReportState[0] == 'all')
              && (rowChildren[i].cells[1].className == allNewMetricReportState[1] || allNewMetricReportState[1] == 'all')
              && (rowChildren[i].cells[2].className == allNewMetricReportState[2] || allNewMetricReportState[2] == 'all')
              && (rowChildren[i].cells[14].className == excludeState || excludeState == 'all')) {
          rowChildren[i].style.display = '';
        }
        else {
          rowChildren[i].style.display = 'none';
        }
      }
    }
  }
}

/**
 * Opens a new window and displays a source file with highlighted line range.
 * @param {string} url The URL of the source file to display.
 * @param {string|number} start The starting line number to highlight.
 * @param {string|number} end The ending line number to highlight.
 * @param {string} highlightColor The CSS color value for highlighting (e.g., '#ffff00').
 */
var newWindow;
function makeNewWindow( url, start, end, highlightColor )
{
    newWindow = window.open("", "");
    // handle Navigator 2, which doesn't have an opener property
    if ( !newWindow.opener )
    {
        newWindow.opener = window;
    }
    // delay writing until window exists in IE/Windows
    writeToWindow(url, start, end, highlightColor);
    var startLine = parseInt(start);
    var id = startLine.toString();
    var element = newWindow.document.getElementById(id);
    var line = getPosition(element);
    newWindow.scrollTo(0, line);
}

/**
 * Reads a text file and returns its contents as an array of lines.
 * Uses XMLHttpRequest or ActiveXObject for cross-browser compatibility.
 * @param {string} url The URL of the text file to read.
 * @return {Array<string>|undefined} Array of file lines, or undefined on error.
 */
function textFileToArray( url )
{
    // If the file path is not in same html domain (not under sub directory), for security reasons opening
    // the text file may be restricted. In order to enable that from firefox, and accessing local files which not under sub-directories:
    // in the browser tab write: about:config
    // set security.fileuri.strict_origin_policy false
    var reader;
    try
    {
       reader = new XMLHttpRequest();
       reader.open("GET", url, false);
    }
    catch (err)
    {
       reader = new ActiveXObject("Microsoft.XMLHTTP");
       reader.open("GET", url, false);
    }
    try{
       reader.send();
    }catch(err){
       newWindow.document.body.innerHTML += "<h3>Failed to open file: " + url + "</h3><br>";
       newWindow.document.body.innerHTML += "Notice, that for security reasons accessing local file from browser is restricted unless the file is under a sub directory (same domain).<br>";
       newWindow.document.body.innerHTML += "So in order to be able to open the source files:<br>";
       newWindow.document.body.innerHTML += "1) The html file should be generated in a parent directory of the source files.<br>";
       newWindow.document.body.innerHTML += "2) The browser settings should be changed to enable accessing local file not in same domain (not under a subdirectory), for example in firefox:<br>";
       newWindow.document.body.innerHTML += "Write in the browser tab: about:config<br>";
       newWindow.document.body.innerHTML += "Then set security.fileuri.strict_origin_policy false<br>";
       return;
   }
   return reader.responseText.split(/\r?\n/);
}

/**
 * Writes file contents to the new window with line numbers and highlighting.
 * Formats the file with line numbers and highlights the specified line range.
 * @param {string} url The URL of the source file.
 * @param {string|number} start The starting line number to highlight.
 * @param {string|number} end The ending line number to highlight.
 * @param {string} highlightColor The CSS color value for highlighting.
 */
function writeToWindow( url, start, end, highlightColor )
{
    var lines = textFileToArray(url);
    if (lines == null || lines.length == 0)
    {
       return;
    }
    var titleTxt = newWindow.document.createTextNode(url);
    var title = newWindow.document.createElement('title');
    title.appendChild(titleTxt);
    newWindow.document.head.appendChild(title);
    var page = "<pre>";
    for(var i in lines)
    {
        var lineNum = parseInt(i) + 1;
        var id = '"' + lineNum.toString() + '"';
        page += "<span id=";
        page += id;
        page += " style=\"color: #c0c0c0; font-size: small; font-family: Courier New\">";
        page += lineNum.toString();
        page += "  </span>";
        page += "<span style=\"";
        if ( lineNum >= start && lineNum <= end )
        {
           page += ("background-color: " + highlightColor + "; ");
        }
        page += "font-size: small; font-family: Courier New\">";
        page += lines[i];
        page += ("</span><br>");
    }
    page += "</pre>";
    newWindow.document.body.innerHTML = page;
}

/**
 * Renders a range of table rows for cover items using infinite scrolling.
 * Creates table rows from the in_coi data array for the specified index range.
 * @param {number} start The starting index in the in_coi array.
 * @param {number} end The ending index (exclusive) in the in_coi array.
 */
function renderRows(start, end) {
  const inBound = window.currentCIData['in_bound'].split(',');
  const outBound = window.currentCIData['out_bound'].split(',');
  const unprocessed = window.currentCIData['unprocessed'].split(',');
  const undetermined = window.currentCIData['undetermined'].split(',');
  const excluded = window.currentCIData['excluded'].split(',');
  const taskTable = document.getElementById(globalTaskName);
  var inCoiString = window.currentCIData.in_coi;
  if (!inCoiString) {
    console.log('Empty in_coi data');
    return;
  }
  var inCoiVector = inCoiString.split(',').filter(function(item) {
    return item.trim() !== '';
  });
  for (let i = start; i < end; i++) {
    var tableBody = '';
    var cid = inCoiVector[i].trim();
    var key = globalTaskName + '_' + cid;
    if (typeof detailedCoverItems !== 'undefined' && detailedCoverItems[key]) {
      var row = detailedCoverItems[key].detailed[0];
      tableBody += '<tr>';
      tableBody += '<td></td>';
      // For the class we need a bigger logic
      if (inBound.includes(cid))
        tableBody += '<td class="' + "in" + '"></td>';
      else if (outBound.includes(cid))
        tableBody += '<td class="' + "out" + '"></td>';
      else if (unprocessed.includes(cid))
        tableBody += '<td class="' + "unproc" + '"></td>';
      else if (undetermined.includes(cid))
        tableBody += '<td class="' + "undet" + '"></td>';
      else if (excluded.includes(cid))
        tableBody += '<td class="' + "excluded" + '"></td>';
      tableBody += '<td><a href="javascript:;" onclick=' + (row.onclick || '') + ';>' + (row.description || '') + '</a></td>';
      tableBody += '<td>' + (row.source_location || '') + '</td>';
      tableBody += '<td>' + (row.expression || '') + '</td>';
      tableBody += '<td style="display: none;">' + cid + '</td>';
      tableBody += '<td>' + (row.cover_item_type || '') + '</td>';
      tableBody += '<td>' + (row.file || '') + '</td>';
      tableBody += '<td>' + (row.instance || '') + '</td>';
      tableBody += '<td>' + (row.waived || '') + '</td>';
      tableBody += '<td>' + (row.module || '') + '</td>';
      tableBody += '<td>' + (row.caused_by || '') + '</td>';
      tableBody += '<td>' + (row.bound || '') + '</td>';
      tableBody += '<td>' + (row.minimal_trace || 'N/A') + '</td>';
      tableBody += '</tr>';
    }
    const tr = document.createElement("tr");
    tr.innerHTML = tableBody;
    taskTable.insertBefore(tr, sentinel); // Insert rows before the sentinel
  }
}

/**
 * Handles IntersectionObserver callbacks for infinite scrolling.
 * When the sentinel element becomes visible, loads the next batch of rows.
 * @param {Array<IntersectionObserverEntry>} entries Array of intersection entries.
 */
function handleIntersection(entries) {
  console.log("IN HERE");
  const entry = entries[0];
  if (entry.isIntersecting) {
    // Calculate the range of rows to render
    window.startIndex = window.endIndex;
    window.endIndex = Math.min(window.totalRows, window.endIndex + window.buffer);

    // Render the next set of rows
    renderRows(window.startIndex, window.endIndex);

    // Unobserve and reobserve the sentinel
    window.observer.unobserve(document.getElementById("sentinel"));
    window.observer.observe(document.getElementById("sentinel"));
  }
}

/**
 * Initializes the table generation process with infinite scrolling.
 * Sets up the initial buffer of rows and configures the total row count.
 * @param {string} taskName The task name for the table being generated.
 */
function generateTableRows(taskName)
{
  // Get in_coi data from global variable set by loadAssertionFileAndPopulate
  if (!window.currentCIData || !window.currentCIData.in_coi) {
    console.log('No in_coi data found in loaded assertion data');
    return;
  }
  // Parse the in_coi vector (it's already a comma-separated string)
  var inCoiString = window.currentCIData.in_coi;
  if (!inCoiString) {
    console.log('Empty in_coi data');
    return;
  }
  var inCoiVector = inCoiString.split(',').filter(function(item) {
    return item.trim() !== '';
  });

  window.buffer = 20; // Number of extra rows to render
  window.totalRows = inCoiVector.length; // Total number of rows
  window.startIndex = 0;
  window.endIndex = 0;

  // Initial render
  endIndex = Math.min(window.buffer, window.totalRows);
  renderRows(window.startIndex, window.endIndex);

  console.log('Found ' + inCoiVector.length + ' cover items in in_coi for task: ' + taskName);
}

/**
 * Shows all table rows in the document by setting their display style to empty string.
 * @return {boolean} Always returns true.
 */
function showAllRows()
{
  var items = document.body.getElementsByTagName("*");
  for (var i = 0; i < items.length; i++) {
     if(items[i].tagName == 'TR') {
        items[i].style.display = '';
     }
   }
   return (true);
}

/**
 * Shows table rows for a specific instance and applies exclusion filter.
 * @param {string} fullInstanceName The full instance name to match table IDs.
 * @return {boolean} Always returns true.
 */
function showInstanceRows(fullInstanceName)
{
  var tables = document.getElementsByTagName('table');
  var matchFound = 0;
  for(var count = 0; count < tables.length; count++) {
    if(tables[count].id.indexOf(fullInstanceName) === 0) {
       matchFound = 1;
      tables[count].style.display = "table";
      showNewMetricTableRowsByStatusExclusive('exfalse');
     }
     else {
       if(matchFound === 1) { break; }
     }
  }
  return (true);
}

/**
 * Shows table rows for a specific task by matching table IDs.
 * @param {string} taskName The task name to match against table IDs.
 * @return {boolean} Always returns true.
 */
function showTaskRows(taskName)
{
  var tables = document.getElementsByTagName('table');
  var matchFound = 0;
  for(var count = 0; count < tables.length; count++) {
    if(tables[count].id.indexOf(taskName) === 0) {
      matchFound = 1;
      tables[count].style.display = "table";
     }
     else {
       if(matchFound === 1) { break; }
     }
  }
  return (true);
}

/**
 * Initializes the page on load, parsing URL parameters and loading assertion data.
 * Sets up the IntersectionObserver for infinite scrolling after data is loaded.
 */
onload = function() {
  if(location.search.match(/tId=/g)){
    var myParam = location.search.split('tId=')[1];
    myParamArr = myParam.split(/_(.+)/);
    // Decode URL-encoded characters (e.g., %3Cembedded%3E -> <embedded>)
    globalTaskName = decodeURIComponent(myParamArr[1].split('&AssertName=')[0]);
    var assertName = myParamArr[1] ? decodeURIComponent(myParamArr[1].split('&AssertName=')[1]) : '';
    var tId = decodeURIComponent(myParamArr[0]);
    console.log('=== URL Decoding Debug ===');
    console.log('Raw globalTaskName:', myParamArr[1].split('&AssertName=')[0]);
    console.log('Decoded globalTaskName:', globalTaskName);
    console.log('Raw tId:', myParamArr[0]);
    console.log('Decoded tId:', tId);
    console.log('========================');

    document.getElementById("assertName").innerHTML = "&nbsp;&nbsp;"+assertName+"";

    // Load the assertion data and THEN call showAssertRows when data is ready
    loadAssertionFileAndPopulate(tId, globalTaskName, function() {
      console.log('Data loaded, now calling showAssertRows');
      showTaskRows(globalTaskName);
      generateTableRows(globalTaskName);
      // Initialize IntersectionObserver
      window.observer = new IntersectionObserver(handleIntersection, {
        root: document.querySelector("#scrollArea"),
        rootMargin: "0px",
        scrollMargin: "0px",
        threshold: 0.5,
      });
      // Start observing the sentinel
      window.observer.observe(document.getElementById("sentinel"));
    });
  }
}