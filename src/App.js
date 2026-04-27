import { useState } from "react";

const DEFAULT_CHORES = [
  { id: 0,  name: "Wash dishes / load dishwasher",         area: "Kitchen",     freq: "daily",    weight: 2, exclude: ["Aria"] },
  { id: 1,  name: "Wipe down counters & stovetop",          area: "Kitchen",     freq: "daily",    weight: 1 },
  { id: 2,  name: "Take out compost / food scraps",         area: "Kitchen",     freq: "daily",    weight: 1 },
  { id: 3,  name: "Sweep kitchen floor",                    area: "Kitchen",     freq: "daily",    weight: 1 },
  { id: 4,  name: "Empty dish rack / dry dishes",           area: "Kitchen",     freq: "daily",    weight: 1, pinned: "Aria" },
  { id: 5,  name: "Wipe dining table",                      area: "Kitchen",     freq: "daily",    weight: 1 },
  { id: 6,  name: "Mop kitchen floor",                      area: "Kitchen",     freq: "weekly",   weight: 2, pinned: "Lucy" },
  { id: 7,  name: "Clean microwave interior",               area: "Kitchen",     freq: "weekly",   weight: 1 },
  { id: 8,  name: "Wipe fridge exterior",                   area: "Kitchen",     freq: "weekly",   weight: 1 },
  { id: 9,  name: "Clean fridge interior",                  area: "Kitchen",     freq: "monthly",  weight: 2 },
  { id: 10, name: "Deep clean oven & stovetop",             area: "Kitchen",     freq: "monthly",  weight: 3 },
  { id: 11, name: "Wipe cabinet fronts",                    area: "Kitchen",     freq: "monthly",  weight: 1 },
  { id: 12, name: "Vacuum living room",                     area: "Living Room", freq: "weekly",   weight: 2, pinned: "Elsa" },
  { id: 13, name: "Dust surfaces & shelves",                area: "Living Room", freq: "weekly",   weight: 1 },
  { id: 14, name: "Wipe down TV & remotes",                 area: "Living Room", freq: "weekly",   weight: 1 },
  { id: 15, name: "Fluff cushions & throw pillows",         area: "Living Room", freq: "weekly",   weight: 1 },
  { id: 16, name: "Deep vacuum sofa/upholstery",            area: "Living Room", freq: "monthly",  weight: 2, pinned: "Elsa" },
  { id: 17, name: "Take out trash & recycling",             area: "Shared",      freq: "weekly",   weight: 1, pinned: "Lucy" },
  { id: 18, name: "Wipe hallway/entryway surfaces",         area: "Shared",      freq: "weekly",   weight: 1 },
  { id: 19, name: "Sweep/vacuum entry & hallways",          area: "Shared",      freq: "weekly",   weight: 2, pinned: "Elsa" },
  { id: 20, name: "Clean washing machine drum",             area: "Shared",      freq: "monthly",  weight: 2 },
  { id: 21, name: "Wipe light switches & door handles",     area: "Shared",      freq: "monthly",  weight: 1 },
  { id: 22, name: "Replace air filters",                    area: "Shared",      freq: "asneeded", weight: 1 },
  { id: 23, name: "Restock shared supplies (soap, paper…)", area: "Shared",      freq: "asneeded", weight: 1 },
  { id: 24, name: "Clean windows & sliding doors",          area: "Shared",      freq: "asneeded", weight: 3 },
  { id: 25, name: "Declutter & reorganize shared spaces",   area: "Shared",      freq: "asneeded", weight: 3 },
];

const PEOPLE     = ["Unassigned", "Elsa", "Lee", "Aria", "Lucy", "Rotating"];
const ASSIGNABLE = ["Elsa", "Lee", "Aria", "Lucy"];

const PERSON_COLORS = {
  Elsa:       { bg: "#fce7f3", text: "#9d174d" },
  Lee:        { bg: "#dbeafe", text: "#1e40af" },
  Aria:       { bg: "#d1fae5", text: "#065f46" },
  Lucy:       { bg: "#fef3c7", text: "#92400e" },
  Rotating:   { bg: "#ede9fe", text: "#5b21b6" },
  Unassigned: { bg: "#f3f4f6", text: "#6b7280" },
};

const WEIGHT_META = {
  1: { label: "Light",  dot: "#86efac" },
  2: { label: "Medium", dot: "#fbbf24" },
  3: { label: "Heavy",  dot: "#f87171" },
};

const FREQ_LABELS = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", asneeded: "As needed" };
const FREQ_COLORS = {
  daily:    { bg: "#dcfce7", text: "#166534" },
  weekly:   { bg: "#dbeafe", text: "#1e40af" },
  monthly:  { bg: "#fef3c7", text: "#92400e" },
  asneeded: { bg: "#f3f4f6", text: "#374151" },
};

// Frequency groups for separate balancing — as-needed is grouped with monthly
const FREQ_GROUPS = [
  { key: "daily",           label: "Daily",            freqs: ["daily"],              color: "#166534", bar: "#86efac" },
  { key: "weekly",          label: "Weekly",           freqs: ["weekly"],             color: "#1e40af", bar: "#93c5fd" },
  { key: "monthly",         label: "Monthly",          freqs: ["monthly"],            color: "#92400e", bar: "#fcd34d" },
];

const AREA_ICONS = { Kitchen: "🍳", "Living Room": "🛋️", Shared: "🏠" };
const AREA_ORDER = ["Kitchen", "Living Room", "Shared"];

let nextId = DEFAULT_CHORES.length;

// Greedy balance for a subset of chores — skips pinned, respects exclude lists
function greedyBalance(subset, weights, updated) {
  const unpinned = subset.filter(c => !c.pinned);
  const sorted = [...unpinned].sort((a, b) => (weights[b.id] ?? 1) - (weights[a.id] ?? 1));
  const totals = {};
  ASSIGNABLE.forEach(p => { totals[p] = 0; });
  // Seed totals with pinned chores' weights so they count toward balance
  subset.filter(c => c.pinned).forEach(c => {
    if (totals[c.pinned] !== undefined) totals[c.pinned] += weights[c.id] ?? 1;
  });
  sorted.forEach(c => {
    const eligible = ASSIGNABLE.filter(p => !(c.exclude ?? []).includes(p));
    const lightest = eligible.reduce((min, p) => totals[p] < totals[min] ? p : min, eligible[0]);
    updated[c.id] = lightest;
    totals[lightest] += weights[c.id] ?? 1;
  });
}

// Run a separate greedy pass per frequency group
function balanceByFrequency(chores, weights, currentAssignments) {
  const updated = { ...currentAssignments };
  FREQ_GROUPS.forEach(({ freqs }) => {
    const subset = chores.filter(c => freqs.includes(c.freq));
    greedyBalance(subset, weights, updated);
  });
  return updated;
}

function WeightDots({ weight }) {
  const meta = WEIGHT_META[weight] ?? WEIGHT_META[1];
  return (
    <span style={{ display: "inline-flex", gap: 3, alignItems: "center" }}>
      {[1, 2, 3].map(i => (
        <span key={i} style={{
          width: 8, height: 8, borderRadius: "50%",
          background: i <= weight ? meta.dot : "#e5e7eb",
          display: "inline-block",
        }} />
      ))}
    </span>
  );
}

export default function ChoreChart() {
  const [chores, setChores]             = useState(DEFAULT_CHORES);
  const [assignments, setAssignments]   = useState(() => {
    const m = {};
    DEFAULT_CHORES.forEach(c => { m[c.id] = c.pinned ?? "Unassigned"; });
    return m;
  });
  const [weights, setWeights]           = useState(() => {
    const m = {};
    DEFAULT_CHORES.forEach(c => { m[c.id] = c.weight; });
    return m;
  });
  const [view, setView]                 = useState("all");
  const [filterPerson, setFilterPerson] = useState("All");
  const [editMode, setEditMode]         = useState(false);

  // --- Chore mutations ---
  const addChore = (area) => {
    const id = nextId++;
    setChores(prev => [...prev, { id, name: "New chore", area, freq: "weekly", weight: 1 }]);
    setAssignments(prev => ({ ...prev, [id]: "Unassigned" }));
    setWeights(prev => ({ ...prev, [id]: 1 }));
  };

  const removeChore = (id) => {
    setChores(prev => prev.filter(c => c.id !== id));
    setAssignments(prev => { const n = { ...prev }; delete n[id]; return n; });
    setWeights(prev => { const n = { ...prev }; delete n[id]; return n; });
  };

  const renameChore = (id, name) =>
    setChores(prev => prev.map(c => c.id === id ? { ...c, name } : c));

  const changeFreq = (id, freq) =>
    setChores(prev => prev.map(c => c.id === id ? { ...c, freq } : c));

  const setPin = (id, person) => {
    // person = null to clear pin
    setChores(prev => prev.map(c => c.id === id ? { ...c, pinned: person || undefined } : c));
    if (person) setAssignments(prev => ({ ...prev, [id]: person }));
  };

  const toggleExclude = (id, person) => {
    setChores(prev => prev.map(c => {
      if (c.id !== id) return c;
      const current = c.exclude ?? [];
      const next = current.includes(person)
        ? current.filter(p => p !== person)
        : [...current, person];
      return { ...c, exclude: next.length ? next : undefined };
    }));
  };

  // --- Assignment / weight mutations ---
  const assign    = (id, person) => setAssignments(prev => ({ ...prev, [id]: person }));
  const setWeight = (id, w)      => setWeights(prev => ({ ...prev, [id]: Number(w) }));

  const autoDistribute = () => setAssignments(balanceByFrequency(chores, weights, assignments));
  const clearAll = () => {
    const m = {};
    chores.forEach(c => { m[c.id] = c.pinned ?? "Unassigned"; });
    setAssignments(m);
  };

  // --- Derived data ---
  const filtered = chores
    .filter(c => view === "all" || c.freq === view)
    .filter(c => filterPerson === "All" || assignments[c.id] === filterPerson);

  const grouped = {};
  AREA_ORDER.forEach(a => { grouped[a] = []; });
  filtered.forEach(c => grouped[c.area]?.push(c));

  const totalAssigned = chores.filter(c => assignments[c.id] !== "Unassigned").length;

  // Per-person, per-frequency-group stats
  const summaryStats = ASSIGNABLE.map(person => ({
    person,
    groups: FREQ_GROUPS.map(fg => ({
      ...fg,
      points: chores
        .filter(c => fg.freqs.includes(c.freq) && assignments[c.id] === person)
        .reduce((sum, c) => sum + (weights[c.id] ?? 1), 0),
      count: chores.filter(c => fg.freqs.includes(c.freq) && assignments[c.id] === person).length,
    })),
    total: chores.filter(c => assignments[c.id] === person).reduce((sum, c) => sum + (weights[c.id] ?? 1), 0),
  }));

  // Max points per freq group across all people (for bar scaling)
  const maxPerGroup = {};
  FREQ_GROUPS.forEach(fg => {
    maxPerGroup[fg.key] = Math.max(
      ...ASSIGNABLE.map(p =>
        chores.filter(c => fg.freqs.includes(c.freq) && assignments[c.id] === p)
              .reduce((sum, c) => sum + (weights[c.id] ?? 1), 0)
      ), 1
    );
  });

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 800, margin: "0 auto", padding: "1.5rem 1rem" }}>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>🏡 Household Chore Chart</h2>
          <p style={{ fontSize: 13, color: "#6b7280", margin: 0 }}>
            {chores.length} chores · {totalAssigned} assigned
            {editMode && <span style={{ marginLeft: 8, color: "#f59e0b", fontWeight: 500 }}>✏️ Edit mode on</span>}
          </p>
        </div>
        <button
          onClick={() => setEditMode(e => !e)}
          style={{
            padding: "6px 14px", borderRadius: 8, fontSize: 13, cursor: "pointer", fontWeight: 500,
            border: editMode ? "1px solid #f59e0b" : "1px solid #d1d5db",
            background: editMode ? "#fef3c7" : "white",
            color: editMode ? "#92400e" : "#374151",
          }}
        >
          {editMode ? "✓ Done editing" : "✏️ Edit chores"}
        </button>
      </div>

      {/* Person legend */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {PEOPLE.filter(p => p !== "Unassigned").map(p => {
          const c = PERSON_COLORS[p];
          return (
            <span key={p} style={{ fontSize: 12, background: c.bg, color: c.text, padding: "3px 10px", borderRadius: 99, fontWeight: 500 }}>
              {p}
            </span>
          );
        })}
        <span style={{ fontSize: 12, color: "#9ca3af", alignSelf: "center", marginLeft: 4 }}>
          Weight: <WeightDots weight={1} /> light &nbsp;<WeightDots weight={2} /> medium &nbsp;<WeightDots weight={3} /> heavy
        </span>
      </div>

      {/* Controls */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 20 }}>
        {["all", "daily", "weekly", "monthly", "asneeded"].map(f => (
          <button key={f} onClick={() => setView(f)} style={{
            padding: "5px 13px", borderRadius: 8, border: "1px solid",
            borderColor: view === f ? "#6366f1" : "#d1d5db",
            background: view === f ? "#6366f1" : "white",
            color: view === f ? "white" : "#374151",
            fontWeight: view === f ? 600 : 400,
            fontSize: 13, cursor: "pointer",
          }}>
            {f === "all" ? "All" : f === "asneeded" ? "As Needed" : FREQ_LABELS[f]}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <select value={filterPerson} onChange={e => setFilterPerson(e.target.value)}
          style={{ fontSize: 13, padding: "5px 10px", borderRadius: 8, border: "1px solid #d1d5db" }}>
          <option value="All">All people</option>
          {PEOPLE.map(p => <option key={p}>{p}</option>)}
        </select>
        <button onClick={autoDistribute} style={{
          padding: "5px 13px", borderRadius: 8, border: "1px solid #6366f1",
          background: "#6366f1", color: "white", fontSize: 13, cursor: "pointer", fontWeight: 500,
        }}>
          ⚖️ Balance by frequency
        </button>
        <button onClick={clearAll} style={{
          padding: "5px 13px", borderRadius: 8, border: "1px solid #fca5a5",
          background: "white", color: "#b91c1c", fontSize: 13, cursor: "pointer",
        }}>
          ✕ Clear
        </button>
      </div>

      {/* Chore sections */}
      {AREA_ORDER.map(area => {
        const items = grouped[area];
        const allAreaChores = chores.filter(c => c.area === area);
        return (
          <div key={area} style={{ marginBottom: 28 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <span style={{ fontSize: 18 }}>{AREA_ICONS[area]}</span>
              <span style={{ fontSize: 15, fontWeight: 700, color: "#111827" }}>{area}</span>
              <span style={{ fontSize: 12, color: "#9ca3af" }}>({allAreaChores.length})</span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 8 }}>
              {(items ?? []).map(c => {
                const fc  = FREQ_COLORS[c.freq] ?? FREQ_COLORS.weekly;
                const who = assignments[c.id] ?? "Unassigned";
                const wc  = PERSON_COLORS[who] ?? PERSON_COLORS.Unassigned;
                const w   = weights[c.id] ?? 1;

                return (
                  <div key={c.id} style={{
                    background: "white",
                    border: "1px solid #e5e7eb",
                    borderLeft: `3px solid ${editMode ? "#f59e0b" : fc.text}`,
                    borderRadius: 10,
                    padding: "10px 12px",
                    position: "relative",
                  }}>
                    {editMode && (
                      <button onClick={() => removeChore(c.id)} title="Remove chore"
                        style={{
                          position: "absolute", top: 6, right: 6,
                          width: 20, height: 20, borderRadius: "50%",
                          border: "1px solid #fca5a5", background: "#fff1f2",
                          color: "#b91c1c", fontSize: 11, cursor: "pointer",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          padding: 0, lineHeight: 1, fontWeight: 700,
                        }}>✕</button>
                    )}

                    {editMode ? (
                      <input value={c.name} onChange={e => renameChore(c.id, e.target.value)}
                        style={{
                          fontSize: 13, fontWeight: 500, color: "#111827",
                          border: "1px solid #e5e7eb", borderRadius: 6,
                          padding: "3px 6px", width: "calc(100% - 28px)",
                          marginBottom: 7, background: "#fffbeb",
                          outline: "none", boxSizing: "border-box",
                        }} />
                    ) : (
                      <p style={{ fontSize: 13, fontWeight: 500, color: "#111827", margin: "0 0 7px", lineHeight: 1.3 }}>
                        {c.name}
                      </p>
                    )}

                    <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
                      {editMode ? (
                        <select value={c.freq} onChange={e => changeFreq(c.id, e.target.value)}
                          style={{
                            fontSize: 11, padding: "2px 6px", borderRadius: 99,
                            border: `1px solid ${fc.text}`, background: fc.bg, color: fc.text,
                            fontWeight: 500, cursor: "pointer",
                          }}>
                          {Object.entries(FREQ_LABELS).map(([val, label]) => (
                            <option key={val} value={val}>{label}</option>
                          ))}
                        </select>
                      ) : (
                        <span style={{ fontSize: 11, background: fc.bg, color: fc.text, padding: "1px 7px", borderRadius: 99 }}>
                          {FREQ_LABELS[c.freq]}
                        </span>
                      )}

                      <select value={who} onChange={e => assign(c.id, e.target.value)}
                        style={{
                          fontSize: 11, padding: "2px 6px", borderRadius: 99,
                          border: `1px solid ${wc.text}`, background: wc.bg, color: wc.text,
                          fontWeight: 500, cursor: "pointer",
                        }}>
                        {PEOPLE.filter(p => !(c.exclude ?? []).includes(p)).map(p => <option key={p}>{p}</option>)}
                      </select>
                      {!editMode && c.pinned && (
                        <span title="Preference pinned" style={{ fontSize: 11, color: "#9ca3af" }}>📌</span>
                      )}

                      <div style={{ display: "inline-flex", gap: 2 }}>
                        {[1, 2, 3].map(n => (
                          <button key={n} onClick={() => setWeight(c.id, n)} title={WEIGHT_META[n].label}
                            style={{
                              width: 22, height: 22, borderRadius: 6,
                              border: w === n ? `1.5px solid ${WEIGHT_META[n].dot}` : "1px solid #e5e7eb",
                              background: w === n ? WEIGHT_META[n].dot + "33" : "white",
                              cursor: "pointer", fontSize: 11, fontWeight: 600,
                              color: w === n ? "#374151" : "#9ca3af",
                              padding: 0, lineHeight: 1,
                            }}>{n}</button>
                        ))}
                      </div>
                    </div>

                    {/* Pin / exclude editor — edit mode only */}
                    {editMode && (
                      <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px dashed #e5e7eb" }}>
                        {/* Pin row */}
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 5 }}>
                          <span style={{ fontSize: 10, color: "#9ca3af", width: 44, flexShrink: 0 }}>📌 Pin to</span>
                          <select
                            value={c.pinned ?? ""}
                            onChange={e => setPin(c.id, e.target.value || null)}
                            style={{
                              fontSize: 11, padding: "2px 6px", borderRadius: 6,
                              border: c.pinned ? "1px solid #f59e0b" : "1px solid #e5e7eb",
                              background: c.pinned ? "#fef3c7" : "#f9fafb",
                              color: c.pinned ? "#92400e" : "#6b7280",
                              cursor: "pointer",
                            }}
                          >
                            <option value="">No pin</option>
                            {ASSIGNABLE.map(p => <option key={p} value={p}>{p}</option>)}
                          </select>
                        </div>
                        {/* Exclude row */}
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 10, color: "#9ca3af", width: 44, flexShrink: 0 }}>🚫 Exclude</span>
                          {ASSIGNABLE.map(p => {
                            const excluded = (c.exclude ?? []).includes(p);
                            return (
                              <button
                                key={p}
                                onClick={() => toggleExclude(c.id, p)}
                                style={{
                                  fontSize: 10, padding: "1px 7px", borderRadius: 99, cursor: "pointer",
                                  border: excluded ? "1px solid #fca5a5" : "1px solid #e5e7eb",
                                  background: excluded ? "#fff1f2" : "#f9fafb",
                                  color: excluded ? "#b91c1c" : "#9ca3af",
                                  fontWeight: excluded ? 600 : 400,
                                  textDecoration: excluded ? "line-through" : "none",
                                }}
                              >{p}</button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {editMode && (
                <button onClick={() => addChore(area)}
                  style={{
                    background: "#fafafa", border: "1.5px dashed #d1d5db",
                    borderRadius: 10, padding: "10px 12px", cursor: "pointer",
                    fontSize: 13, color: "#9ca3af",
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                    minHeight: 72,
                  }}>
                  <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Add chore
                </button>
              )}
            </div>
          </div>
        );
      })}

      {/* Summary footer */}
      <div style={{ marginTop: 8, padding: "16px", background: "#f9fafb", borderRadius: 10, border: "1px solid #e5e7eb" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <p style={{ fontSize: 13, fontWeight: 600, color: "#374151", margin: 0 }}>Workload summary</p>
          {/* Freq group legend */}
          <div style={{ display: "flex", gap: 10 }}>
            {FREQ_GROUPS.map(fg => (
              <span key={fg.key} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "#6b7280" }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: fg.bar, display: "inline-block" }} />
                {fg.label}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {summaryStats.map(({ person, groups, total }) => {
            const pc = PERSON_COLORS[person];
            return (
              <div key={person}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span style={{ fontSize: 12, background: pc.bg, color: pc.text, padding: "2px 8px", borderRadius: 99, fontWeight: 500 }}>
                    {person}
                  </span>
                  <span style={{ fontSize: 11, color: "#9ca3af" }}>
                    {groups.map(g => `${g.count} ${g.label.split(" ")[0].toLowerCase()}`).join(" · ")} · <strong style={{ color: "#374151" }}>{total} pts total</strong>
                  </span>
                </div>
                {/* Three stacked bars, one per freq group */}
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {groups.map(fg => {
                    const pct = Math.round((fg.points / maxPerGroup[fg.key]) * 100);
                    return (
                      <div key={fg.key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 10, color: "#9ca3af", width: 52, textAlign: "right", flexShrink: 0 }}>
                          {fg.label.split(" ")[0]}
                        </span>
                        <div style={{ flex: 1, height: 8, background: "#e5e7eb", borderRadius: 99, overflow: "hidden" }}>
                          <div style={{
                            width: `${pct}%`, height: "100%",
                            background: fg.bar,
                            borderRadius: 99,
                            transition: "width 0.35s ease",
                          }} />
                        </div>
                        <span style={{ fontSize: 10, color: "#6b7280", width: 30, flexShrink: 0 }}>
                          {fg.points} pt{fg.points !== 1 ? "s" : ""}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <p style={{ fontSize: 11, color: "#9ca3af", margin: "12px 0 0" }}>
          ⚖️ Balance by frequency runs a separate pass for daily, weekly, and monthly chores. As-needed chores are excluded from balancing.
        </p>
      </div>

    </div>
  );
}