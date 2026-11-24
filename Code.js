// When DO_DELETE is false the messages that would be deleted are listed but not deleted.
// When DO_DELETE is true they are deleted.
const DO_DELETE = false;

function main() {
  // Delete all but 3 latest messages from each sender with ONLY the TEMP label
  pruneByLabel('BikeRoutes', 2);
  // Delete all but 5 latest messages from each sender in the Forums category (with no user labels)
  //pruneByCategory('Forums', 5);
}

function pruneByLabel(labelName, keepCount) {
  var label = GmailApp.getUserLabelByName(labelName);
  if (!label) {
    Logger.log("Label not found: " + labelName);
    return;
  }
  var threads = label.getThreads();
  if (!threads || threads.length === 0) {
    Logger.log("No messages with label: " + labelName);
    return;
  }
  pruneThreads(filterDisallowedLabels(threads, labelName), keepCount);
}

function pruneByCategory(categoryName, keepCount) {
  // has:nouserlabels excludes threads with any custom label right at search time
  var threads = GmailApp.search("category:" + categoryName + " has:nouserlabels");
  if (!threads || threads.length === 0) {
    Logger.log("No unlabeled messages in category: " + categoryName);
    return;
  }
  pruneThreads(threads, keepCount);
}

function filterDisallowedLabels(threads, allowedLabelName) {
  var result = []
  for (const thread of threads) {
    if (!hasOtherLabel(thread, allowedLabelName)) {
      result.push(thread);
    }
  }
  return result;
}

function hasOtherLabel(thread, allowedLabelName) {
  for (const label of thread.getLabels()) {
    if (label.getName() !== allowedLabelName) {
      Logger.log('Message kept due to label: ' + label.getName());
      for (const msg of thread.getMessages()) {
        logMsg(msg);
      }
      return true;
    }
  }
  return false;
}


function pruneThreads(threads, keepCount) {
  // Keep only threads that have no user labels other than allowedLabelName
  //var eligibleThreads = filterDisallowedLabels(threads, allowedLabelName);
  //var eligibleThreads = threads.filter(function(thread) {
  //  for (const label of thread.getLabels()) {
  //    if (label.getName() !== allowedLabelName) {
  //      Logger.log("Message kept due to label " + label);
  //      for (const msg of thread.getMessages()) {
  //        logMsg(msg);
  //      }
  //      return false;
  //    }
  //  }
  //  //var labels = thread.getLabels();
  //  //for (var l = 0; l < labels.length; l++) {
  //  //  const label = labels[l];
  //  //  if (label.getName() !== allowedLabelName) {
  //  //    Logger.log("Message kept due to label " + label);
  //  //    return false;
  //  //  }
  //  //}
  //  return true;
  //});

  if (threads.length === 0) {
    Logger.log("No eligible threads after filtering out threads with other labels.");
    return;
  }

  var topBySender = {};
  var toTrash = [];
  var myEmail = Session.getActiveUser().getEmail().toLowerCase();
  var allThreadMessages = GmailApp.getMessagesForThreads(threads);

  for (var i = 0; i < allThreadMessages.length; i++) {
    var messages = allThreadMessages[i];
    for (var j = 0; j < messages.length; j++) {
      var msg = messages[j];
      if (msg.isInTrash()) {
        continue; // already in trash
      }
      var senderEmail = getSenderEmail(msg);
      if (senderEmail === myEmail) {
        continue; // sent by me
      }
      var time = msg.getDate().getTime();
      var list = topBySender[senderEmail];
      if (!list) {
        topBySender[senderEmail] = [{ msg: msg, time: time }];
      } else if (list.length < keepCount) {
        list.push({ msg: msg, time: time });
        list.sort(function(a, b) { return a.time - b.time; });
      } else if (time <= list[0].time) {
        toTrash.push(msg);
      } else {
        toTrash.push(list[0].msg);
        list[0] = { msg: msg, time: time };
        list.sort(function(a, b) { return a.time - b.time; });
      }
    }
  }

  Logger.log("=== Kept Messages (topBySender) ===");
  for (var sender in topBySender) {
    if (topBySender.hasOwnProperty(sender)) {
      Logger.log("Sender: " + sender + " (Keeping " + topBySender[sender].length + ")");
      topBySender[sender].forEach(function(item) {
        //Logger.log(" - [" + getFormattedDate(item.msg) + "] " + item.msg.getSubject());
        logMsg(item.msg);
      });
    }
  }

  // Log messages to delete
  if (DO_DELETE) {
    Logger.log("=== Messages that will be deleted ===");
  } else {
    Logger.log("=== Messages that would be deleted ===");
  }
  if (toTrash.length === 0) {
    Logger.log(" none");
    return;
  }
  for (var k = 0; k < toTrash.length; k++) {
    var trashMsg = toTrash[k];
    Logger.log(
      " - " + getFormattedDate(trashMsg) + " " + getSenderEmail(trashMsg)
      + " '" + trashMsg.getSubject() + "'");
  }
  if (!DO_DELETE || toTrash.length === 0) {
    return;
  }
  // Batch trash in chunks of 100
  for (var m = 0; m < toTrash.length; m += 100) {
    GmailApp.moveMessagesToTrash(toTrash.slice(m, m + 100));
  }
}

function getSenderEmail(msg) {
  var rawFrom = msg.getFrom();
  var emailMatch = rawFrom.match(/<([^>]+)>/);
  return (emailMatch ? emailMatch[1] : rawFrom).trim().toLowerCase();
}

const TZ = Session.getScriptTimeZone();

function getFormattedDate(msg) {
  return Utilities.formatDate(msg.getDate(), TZ, "yyyy/MM/dd");
}

function logMsg(msg) {
  Logger.log(" - [" + getFormattedDate(msg) + "] " + msg.getSubject());
}
