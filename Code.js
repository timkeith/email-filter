// When DO_DELETE is false the messages that would be deleted are listed but not delete.
// When DO_DELETE is true they are deleted.
DO_DELETE = false;

function main() {
  // delete all but 3 latest messages from each sender with the TEMP label
  pruneByLabel('TEMP', 3);
  // delete all but 10 latest messages from each sender in the Forums category
  //pruneByCategory('Forums', 10);
}

// Delete all but the last keepCount messages from each sender under this label
function pruneByLabel(labelName, keepCount) {
  var label = GmailApp.getUserLabelByName(labelName);
  if (!label) {
    Logger.log("Label not found: " + labelName);
    return;
  }
  var threads = label.getThreads();
  if (!threads || threads.length == 0) {
    Logger.log("No messages with label: " + labelName);
    return;
  }
  pruneThreads(label.getThreads(), keepCount);
}

// Delete all but the last keepCount messages from each sender under this category
function pruneByCategory(categoryName, keepCount) {
  var threads = GmailApp.search("category:" + categoryName);
  if (!threads || threads.length == 0) {
    Logger.log("No messages in category: " + categoryName);
    return;
  }
  pruneThreads(threads, keepCount);
}

function pruneThreads(threads, keepCount) {
  // senderEmail -> sorted list of keepCount newest so far as {msg: , time: }
  var topBySender = {};
  var toTrash = [];
  for (var i = 0; i < threads.length; i++) {
    var messages = threads[i].getMessages();
    for (var j = 0; j < messages.length; j++) {
      var msg = messages[j];
      var time = msg.getDate().getTime();
      var senderEmail = getSenderEmail(msg);
      var list = topBySender[senderEmail];
      if (!list) {
        topBySender[senderEmail] = [{ msg: msg, time: time }];
      } else if (list.length < keepCount) {  // list not full yet
        list.push({ msg: msg, time: time });
        list.sort(function(a, b) { return a.time - b.time; });
      } else if (time <= list[0].time) {
        toTrash.push(msg);  // msg older than all in list
      } else {  // msg replaces oldest in list
        toTrash.push(list[0].msg);
        list[0] = { msg: msg, time: time };
        list.sort(function(a, b) { return a.time - b.time; });
      }
    }
  }
  Logger.log("Found " + toTrash.length + " to trash");
  for (var i = 0; i < toTrash.length; i++) {
    var msg = toTrash[i];
    var formattedDate = Utilities.formatDate(
      msg.getDate(), Session.getScriptTimeZone(), "yyyy/MM/dd");
    var senderEmail = getSenderEmail(msg);
    Logger.log("Trashing: " + formattedDate + " " + senderEmail + " '" + msg.getSubject() + "'");
  }
  if (!DO_DELETE) {
    return;
  }
  // Batch trash in chunks of 100 (GmailApp.moveMessagesToTrash limit per call)
  for (var i = 0; i < toTrash.length; i += 100) {
    GmailApp.moveMessagesToTrash(toTrash.slice(i, i + 100));
  }
}

function getSenderEmail(msg) {
  var rawFrom = msg.getFrom();
  var emailMatch = rawFrom.match(/<([^>]+)>/);
  return (emailMatch ? emailMatch[1] : rawFrom).trim().toLowerCase();
}
