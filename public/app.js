const { useEffect, useMemo, useState } = React;

const emptyForm = {
  name: "",
  dateOfBirth: "",
  jobTitle: "",
  notes: "",
};

function App() {
  const [view, setView] = useState("entry");
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    loadRecords();
  }, []);

  async function loadRecords() {
    setLoading(true);
    try {
      const response = await fetch("/api/records");
      const data = await response.json();
      setRecords(data.records || []);
    } finally {
      setLoading(false);
    }
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  }

  async function saveRecord(event) {
    event.preventDefault();
    setStatus("");
    const response = await fetch("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    if (!response.ok) {
      setErrors(data.errors || { form: data.error || "Could not save record." });
      return;
    }
    setForm(emptyForm);
    setErrors({});
    setStatus("Record saved.");
    await loadRecords();
    setView("admin");
  }

  async function deleteRecord(id) {
    const response = await fetch(`/api/records/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (response.ok) {
      await loadRecords();
    }
  }

  const filteredRecords = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return records;
    return records.filter((record) =>
      [record.name, record.dateOfBirth, record.jobTitle, record.notes]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  }, [records, query]);

  return (
    React.createElement("main", { className: "app-shell" },
      React.createElement("header", { className: "topbar" },
        React.createElement("div", null,
          React.createElement("h1", null, "Data Entry"),
          React.createElement("p", null, "Capture people records and review them in the admin dashboard.")
        ),
        React.createElement("nav", { className: "tabs", "aria-label": "Views" },
          React.createElement("button", {
            className: view === "entry" ? "active" : "",
            onClick: () => setView("entry")
          }, "Entry Form"),
          React.createElement("button", {
            className: view === "admin" ? "active" : "",
            onClick: () => setView("admin")
          }, `Admin (${records.length})`)
        )
      ),
      view === "entry"
        ? React.createElement(EntryForm, {
            form,
            errors,
            status,
            onChange: updateField,
            onSubmit: saveRecord
          })
        : React.createElement(AdminDashboard, {
            records: filteredRecords,
            query,
            loading,
            onQuery: setQuery,
            onDelete: deleteRecord,
            onRefresh: loadRecords
          })
    )
  );
}

function EntryForm({ form, errors, status, onChange, onSubmit }) {
  return (
    React.createElement("section", { className: "panel form-panel" },
      React.createElement("form", { onSubmit, noValidate: true },
        React.createElement("div", { className: "field-grid" },
          React.createElement(Field, {
            label: "Name",
            error: errors.name,
            input: React.createElement("input", {
              value: form.name,
              onChange: (event) => onChange("name", event.target.value),
              placeholder: "Jane Doe",
              autoFocus: true
            })
          }),
          React.createElement(Field, {
            label: "Date of Birth",
            error: errors.dateOfBirth,
            input: React.createElement("input", {
              type: "date",
              value: form.dateOfBirth,
              onChange: (event) => onChange("dateOfBirth", event.target.value)
            })
          }),
          React.createElement(Field, {
            label: "Job Title",
            error: errors.jobTitle,
            input: React.createElement("input", {
              value: form.jobTitle,
              onChange: (event) => onChange("jobTitle", event.target.value),
              placeholder: "Operations Manager"
            })
          }),
          React.createElement(Field, {
            label: "Notes",
            error: errors.notes,
            wide: true,
            input: React.createElement("textarea", {
              value: form.notes,
              onChange: (event) => onChange("notes", event.target.value),
              placeholder: "Add any helpful notes...",
              rows: 6
            })
          })
        ),
        errors.form && React.createElement("div", { className: "error-banner" }, errors.form),
        status && React.createElement("div", { className: "success-banner" }, status),
        React.createElement("div", { className: "actions" },
          React.createElement("button", { type: "submit", className: "primary" }, "Save Record")
        )
      )
    )
  );
}

function Field({ label, input, error, wide }) {
  return (
    React.createElement("label", { className: wide ? "field wide" : "field" },
      React.createElement("span", null, label),
      input,
      error && React.createElement("small", null, error)
    )
  );
}

function AdminDashboard({ records, query, loading, onQuery, onDelete, onRefresh }) {
  return (
    React.createElement("section", { className: "panel" },
      React.createElement("div", { className: "dashboard-bar" },
        React.createElement("input", {
          value: query,
          onChange: (event) => onQuery(event.target.value),
          placeholder: "Search records..."
        }),
        React.createElement("button", { onClick: onRefresh }, loading ? "Refreshing..." : "Refresh")
      ),
      React.createElement("div", { className: "table-wrap" },
        React.createElement("table", null,
          React.createElement("thead", null,
            React.createElement("tr", null,
              React.createElement("th", null, "Name"),
              React.createElement("th", null, "Date of Birth"),
              React.createElement("th", null, "Job Title"),
              React.createElement("th", null, "Notes"),
              React.createElement("th", null, "Created"),
              React.createElement("th", null, "")
            )
          ),
          React.createElement("tbody", null,
            records.length
              ? records.map((record) => React.createElement("tr", { key: record.id },
                  React.createElement("td", null, record.name),
                  React.createElement("td", null, record.dateOfBirth),
                  React.createElement("td", null, record.jobTitle),
                  React.createElement("td", { className: "notes-cell" }, record.notes || "-"),
                  React.createElement("td", null, formatDateTime(record.createdAt)),
                  React.createElement("td", null,
                    React.createElement("button", {
                      className: "danger",
                      onClick: () => onDelete(record.id)
                    }, "Delete")
                  )
                ))
              : React.createElement("tr", null,
                  React.createElement("td", { colSpan: 6, className: "empty" }, loading ? "Loading records..." : "No records found.")
                )
          )
        )
      )
    )
  );
}

function formatDateTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(App));
