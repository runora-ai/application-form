const applicationForm = document.querySelector("#applicationForm");
const formStatus = document.querySelector("#formStatus");
const paymentInterestForm = document.querySelector("#paymentInterestForm");
const paymentStatus = document.querySelector("#paymentStatus");
const submissionsList = document.querySelector("#submissionsList");

function formToObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function clearErrors(form) {
  form.querySelectorAll("small[data-error-for]").forEach((node) => {
    node.textContent = "";
  });
}

function showErrors(form, errors) {
  Object.entries(errors || {}).forEach(([field, message]) => {
    const target = form.querySelector(`[data-error-for="${field}"]`);
    if (target) target.textContent = message;
  });
}

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || "Request failed.");
    error.data = data;
    throw error;
  }
  return data;
}

if (applicationForm) {
  applicationForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors(applicationForm);
    formStatus.textContent = "Saving application...";

    try {
      await postJson("/api/applications", formToObject(applicationForm));
      applicationForm.reset();
      formStatus.textContent = "Application saved. We have your automation request.";
    } catch (error) {
      showErrors(applicationForm, error.data && error.data.errors);
      formStatus.textContent = "Please fix the highlighted fields.";
    }
  });
}

if (paymentInterestForm) {
  paymentInterestForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    paymentStatus.textContent = "Saving interest...";

    try {
      await postJson("/api/payment-interest", formToObject(paymentInterestForm));
      paymentInterestForm.reset();
      paymentStatus.textContent = "Saved. Provider connection can be added after setup details are confirmed.";
    } catch (error) {
      paymentStatus.textContent = "Could not save payment interest.";
    }
  });
}

if (submissionsList) {
  fetch("/api/applications")
    .then((response) => response.json())
    .then((data) => {
      const applications = data.applications || [];
      if (!applications.length) {
        submissionsList.innerHTML = "<p class=\"empty-state\">No applications yet.</p>";
        return;
      }

      submissionsList.innerHTML = applications
        .map((item) => `
          <article class="submission-card">
            <div>
              <strong>${escapeHtml(item.companyName)}</strong>
              <span>${escapeHtml(item.industry)}</span>
            </div>
            <p>${escapeHtml(item.automationRequirements)}</p>
            <footer>
              <span>${escapeHtml(item.contact)}</span>
              <a href="mailto:${escapeHtml(item.email)}">${escapeHtml(item.email)}</a>
            </footer>
          </article>
        `)
        .join("");
    })
    .catch(() => {
      submissionsList.innerHTML = "<p class=\"empty-state\">Unable to load submissions.</p>";
    });
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#039;");
}
