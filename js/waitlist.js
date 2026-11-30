/* Waitlist entries stay in localStorage on this browser. */
(function () {
  var KEY = "orderscribe.waitlist.v1";
  var form = document.getElementById("waitlist-form");
  var success = document.getElementById("waitlist-success");
  var saved = document.getElementById("waitlist-saved");
  var list = document.getElementById("waitlist-list");
  if (!form || !list) return;

  function load() {
    try {
      var parsed = JSON.parse(localStorage.getItem(KEY) || "");
      if (!parsed || !Array.isArray(parsed.entries)) return { entries: [] };
      return parsed;
    } catch (err) {
      return { entries: [] };
    }
  }

  function render(data) {
    list.replaceChildren();
    if (!data.entries.length) {
      saved.hidden = true;
      return;
    }
    saved.hidden = false;
    data.entries.slice().reverse().forEach(function (entry) {
      var item = document.createElement("li");
      item.textContent = entry.name + " · " + entry.company + " · " + entry.email + " · " + entry.role;
      list.appendChild(item);
    });
  }

  render(load());

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var name = document.getElementById("wl-name").value.trim();
    var company = document.getElementById("wl-company").value.trim();
    var email = document.getElementById("wl-email").value.trim();
    var role = document.getElementById("wl-role").value;
    if (!name || !company || !email || !role || email.indexOf("@") === -1) {
      success.hidden = false;
      success.textContent = "Add a name, company, role, and a valid email.";
      return;
    }
    var data = load();
    var key = email.toLowerCase();
    var existing = null;
    data.entries.forEach(function (entry) {
      if (entry.email.toLowerCase() === key) existing = entry;
    });
    if (existing) {
      existing.name = name;
      existing.company = company;
      existing.role = role;
      existing.updatedAt = new Date().toISOString();
      success.textContent = "Updated the entry saved in this browser for " + email + ". Nothing was sent to a server.";
    } else {
      data.entries.push({
        name: name,
        company: company,
        email: email,
        role: role,
        createdAt: new Date().toISOString()
      });
      success.textContent = "You’re on the list — saved in this browser only. This demo has no server, so the entry stays on this device.";
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (err) {
      success.hidden = false;
      success.textContent = "This browser blocked local storage, so the entry could not be saved.";
      return;
    }
    success.hidden = false;
    form.reset();
    render(data);
  });
})();
