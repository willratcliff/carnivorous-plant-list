// Phamcliff Farm order handler (Google Apps Script, deployed as a web app).
//
// Receives the JSON the cart posts, emails Will and the customer, and, when the
// customer opted into the citizen-science flytrap experiment, appends a row to a tracking
// spreadsheet so they can be checked on later.
//
// Also keeps the record of single-use discount codes (`once: true` in sales.js):
// doGet tells the cart whether a code has been used, and doPost uses it up when
// the order comes in. If an order falls through, see releaseOneTimeCode below.
//
// NOT what is deployed right now: the live script (version 6, Dec 25 2026) is this file
// minus the experiment logging, which was never deployed. Deploying this file adds
// Sheets/Drive access, and orders can fail until Will authorizes it, so run
// setupExperimentSheet from the editor (and approve the prompt) BEFORE deploying.
//
// After editing this file: paste it into the Apps Script project, then
// Deploy > Manage deployments > Edit > Version: New version > Deploy.
// The first run that touches the spreadsheet will ask you to authorize
// the Sheets/Drive scope once.

var EXPERIMENT_SHEET_NAME = "Phamcliff Flytrap Citizen Science";
var EXPERIMENT_HEADERS = [
  "Logged", "Name", "Email", "City", "State", "Regime", "Growing setup", "Setup notes",
  "Order subtotal", "Check-in due", "Checked in?", "How is it doing?"
];
var CHECK_IN_DAYS = 365;   // first check-in; Will is most curious a year or two out

function doPost(e) {
  var claimedCode = "";
  var orderSent = false;
  try {
    var data = JSON.parse(e.postData.contents);
    var subject = "Plant Order - Phamcliff Farm";

    if (data.oneTimeCode) {
      if (!claimOneTimeCode(data.oneTimeCode, data.customerEmail)) {
        return jsonReply({ status: "code_used" });   // nothing is emailed
      }
      claimedCode = data.oneTimeCode;
    }

    GmailApp.sendEmail("will@phamcliff.com", subject, "New order received:\n\n" + data.body);
    orderSent = true;

    if (data.customerEmail) {
      var confirmation = "Hi,\n\n" +
        "Thanks for your order! Here is a copy for your records:\n\n" +
        data.body +
        "\n\n------------------\n" +
        "Once I receive payment, I usually ship within 24h. If you have any questions, " +
        "reply to this email or reach me at will@phamcliff.com.\n\n";

      if (data.experiment && data.experiment.optIn) {
        confirmation +=
          "About the free division: it's a typical Venus flytrap I've grown without a winter " +
          "rest for three years. Pot it up like any other flytrap and give it as much light as " +
          "you can. Whichever regime you picked (dormancy or no dormancy), stick with it, and " +
          "I'll check in over the coming years to hear how it did. If it struggles, that's " +
          "useful to know too!\n\n";
      }

      confirmation +=
        "- Will\n" +
        "Phamcliff Farm\n" +
        "https://phamcliff.com";

      GmailApp.sendEmail(data.customerEmail, "Your Phamcliff Farm order", confirmation);
    }

    // Experiment tracking. Kept in its own try/catch so a spreadsheet hiccup
    // can never block the order emails above.
    if (data.experiment && data.experiment.optIn) {
      try {
        logExperimentParticipant(data.experiment);
      } catch (sheetErr) {
        GmailApp.sendEmail("will@phamcliff.com",
          "Experiment log failed - Phamcliff Farm",
          "Could not write this participant to the spreadsheet:\n\n" +
          JSON.stringify(data.experiment, null, 2) + "\n\nError: " + sheetErr);
      }
    }

    return jsonReply({ status: "ok" });

  } catch (err) {
    // The order never reached Will, so give the customer their code back.
    if (claimedCode && !orderSent) {
      PropertiesService.getScriptProperties().deleteProperty(oneTimeKey(codeHash(claimedCode)));
    }
    return jsonReply({ status: "error", orderSent: orderSent, message: err.toString() });
  }
}

function jsonReply(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ── Single-use discount codes ───────────────────────────────────────
// Used codes are remembered in script properties, by SHA-256 hash (the same
// hash as in sales.js), with when and by whom they were used.

// The cart calls .../exec?codeStatus=<hash> when a one-time code is applied.
function doGet(e) {
  var hash = String((e && e.parameter && e.parameter.codeStatus) || "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) return jsonReply({ status: "ok" });
  var used = PropertiesService.getScriptProperties().getProperty(oneTimeKey(hash)) !== null;
  return jsonReply({ status: "ok", used: used });
}

function oneTimeKey(hash) { return "ONCE_" + hash; }

function codeHash(code) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    String(code).trim().toUpperCase(), Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    return ("0" + (b & 0xff).toString(16)).slice(-2);
  }).join("");
}

// Marks the code used and returns true, or returns false if it already was.
// The lock stops two orders sent at the same moment from both getting it.
function claimOneTimeCode(code, email) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var props = PropertiesService.getScriptProperties();
    var key = oneTimeKey(codeHash(code));
    if (props.getProperty(key) !== null) return false;
    props.setProperty(key, JSON.stringify({ usedAt: new Date().toISOString(), email: email || "" }));
    return true;
  } finally {
    lock.releaseLock();
  }
}

// Run from the editor to see which one-time codes have been used, and by whom.
function listUsedOneTimeCodes() {
  var all = PropertiesService.getScriptProperties().getProperties();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf("ONCE_") === 0) Logger.log(k.slice(5) + "  " + all[k]);
  });
}

// Makes a used code work again (e.g. the order was never paid for). Put the code
// between the quotes, run this from the editor, then blank it again.
// No redeploy needed, and don't save the code into the public repo copy.
function releaseOneTimeCode() {
  var code = "";
  if (!code) { Logger.log("Put the code between the quotes first."); return; }
  PropertiesService.getScriptProperties().deleteProperty(oneTimeKey(codeHash(code)));
  Logger.log("Released.");
}

// Returns the tracking spreadsheet, creating it (in your Drive root) on first
// use and remembering its ID in script properties.
function getExperimentSheet() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty("EXPERIMENT_SHEET_ID");
  var ss = null;
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(EXPERIMENT_SHEET_NAME);
    props.setProperty("EXPERIMENT_SHEET_ID", ss.getId());
    var first = ss.getSheets()[0];
    first.setName("Participants");
    first.appendRow(EXPERIMENT_HEADERS);
    first.setFrozenRows(1);
  }
  return ss.getSheets()[0];
}

function logExperimentParticipant(ex) {
  var sheet = getExperimentSheet();
  var now = new Date();
  var checkIn = new Date(now.getTime() + CHECK_IN_DAYS * 24 * 60 * 60 * 1000);
  sheet.appendRow([
    now,
    ex.name || "",
    ex.email || "",
    ex.city || "",
    ex.state || "",
    ex.regime || "",
    ex.setup || "",
    ex.notes || "",
    typeof ex.subtotal === "number" ? ex.subtotal : "",
    checkIn,
    "",   // Checked in?
    ""    // How is it doing?
  ]);
}

// Run this once from the editor to create the spreadsheet ahead of time and
// print its URL in the log (View > Logs / Execution log).
function setupExperimentSheet() {
  var sheet = getExperimentSheet();
  Logger.log(sheet.getParent().getUrl());
}
