import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm";
import scrollama from "https://cdn.jsdelivr.net/npm/scrollama@3.2.0/+esm";

const REPO_URL = "https://github.com/alexa45394/portfolio";

let xScale;
let yScale;
let commits = [];
let currentCommits = [];
let scroller;

const languageColors = d3.scaleOrdinal(d3.schemeTableau10);

async function loadData() {
  const data = await d3.csv("loc.csv", (row) => ({
    ...row,
    line: Number(row.line),
    depth: Number(row.depth),
    length: Number(row.length),
    date: new Date(row.date + "T00:00" + row.timezone),
    datetime: new Date(row.datetime),
  }));

  return data;
}

function processCommits(data) {
  return d3
    .groups(data, (d) => d.commit)
    .map(([commit, lines]) => {
      const first = lines[0];
      const { author, date, time, timezone, datetime } = first;

      const ret = {
        id: commit,
        url: `${REPO_URL}/commit/${commit}`,
        author,
        date,
        time,
        timezone,
        datetime,
        hourFrac: datetime.getHours() + datetime.getMinutes() / 60,
        totalLines: lines.length,
      };

      Object.defineProperty(ret, "lines", {
        value: lines,
        enumerable: false,
        writable: false,
        configurable: false,
      });

      return ret;
    })
    .sort((a, b) => d3.ascending(a.datetime, b.datetime));
}

function getVisibleLines(visibleCommits) {
  return visibleCommits.flatMap((d) => d.lines);
}

function renderCommitInfo(visibleCommits) {
  const data = getVisibleLines(visibleCommits);
  const stats = d3.select("#stats");
  stats.selectAll("*").remove();

  if (data.length === 0) {
    stats.append("p").text("No code has been added yet.");
    return;
  }

  const fileLengths = d3.rollups(
    data,
    (v) => d3.max(v, (d) => d.line),
    (d) => d.file
  );

  const workByPeriod = d3.rollups(
    data,
    (v) => v.length,
    (d) => d.datetime.toLocaleString("en", { dayPeriod: "short" })
  );

  const workByDay = d3.rollups(
    data,
    (v) => v.length,
    (d) => d.datetime.toLocaleString("en", { weekday: "long" })
  );

  const longestFile = d3.greatest(fileLengths, (d) => d[1]);
  const maxPeriod = d3.greatest(workByPeriod, (d) => d[1])?.[0];
  const maxDay = d3.greatest(workByDay, (d) => d[1])?.[0];

  const statsData = [
    ["Visible LOC", data.length],
    ["Visible commits", visibleCommits.length],
    ["Files", d3.group(data, (d) => d.file).size],
    ["Authors", d3.group(data, (d) => d.author).size],
    ["Average line length", d3.format(".1f")(d3.mean(data, (d) => d.length))],
    ["Max depth", d3.max(data, (d) => d.depth)],
    ["Longest file", `${longestFile?.[0] ?? "N/A"} (${longestFile?.[1] ?? 0})`],
    ["Most work done", `${maxPeriod ?? "N/A"} on ${maxDay ?? "N/A"}`],
  ];

  const dl = stats.append("dl").attr("class", "stats");

  for (const [label, value] of statsData) {
    const item = dl.append("div").attr("class", "stat");
    item.append("dt").html(label === "Visible LOC" ? 'Visible <abbr title="Lines of code">LOC</abbr>' : label);
    item.append("dd").text(value);
  }
}

function renderTooltipContent(commit) {
  if (!commit || Object.keys(commit).length === 0) return;

  const link = document.getElementById("commit-link");
  const date = document.getElementById("commit-date");
  const time = document.getElementById("commit-time");
  const author = document.getElementById("commit-author");
  const lines = document.getElementById("commit-lines");

  link.href = commit.url;
  link.textContent = commit.id.slice(0, 7);

  date.textContent = commit.datetime?.toLocaleString("en", {
    dateStyle: "full",
  });

  time.textContent = commit.datetime?.toLocaleString("en", {
    timeStyle: "short",
  });

  author.textContent = commit.author;
  lines.textContent = commit.totalLines;
}

function updateTooltipVisibility(isVisible) {
  const tooltip = document.getElementById("commit-tooltip");
  tooltip.hidden = !isVisible;
}

function updateTooltipPosition(event) {
  const tooltip = document.getElementById("commit-tooltip");
  tooltip.style.left = `${event.clientX + 14}px`;
  tooltip.style.top = `${event.clientY + 14}px`;
}

function paddedDateDomain(visibleCommits) {
  const extent = d3.extent(visibleCommits, (d) => d.datetime);
  const start = extent[0];
  const end = extent[1];

  if (!start || !end) {
    const now = new Date();
    return [d3.timeDay.offset(now, -1), d3.timeDay.offset(now, 1)];
  }

  if (+start === +end) {
    return [d3.timeDay.offset(start, -1), d3.timeDay.offset(end, 1)];
  }

  return [start, end];
}

function isCommitSelected(selection, commit) {
  if (!selection) return false;

  const [[x0, y0], [x1, y1]] = selection;
  const x = xScale(commit.datetime);
  const y = yScale(commit.hourFrac);

  return x >= x0 && x <= x1 && y >= y0 && y <= y1;
}

function renderSelectionCount(selection) {
  const selectedCommits = selection
    ? currentCommits.filter((d) => isCommitSelected(selection, d))
    : [];

  const countElement = document.querySelector("#selection-count");
  countElement.textContent = `${selectedCommits.length || "No"} commits selected`;

  return selectedCommits;
}

function renderLanguageBreakdown(selection) {
  const selectedCommits = selection
    ? currentCommits.filter((d) => isCommitSelected(selection, d))
    : [];

  const container = document.getElementById("language-breakdown");
  container.innerHTML = "";

  if (selectedCommits.length === 0) return;

  const lines = selectedCommits.flatMap((d) => d.lines);

  const breakdown = d3.rollup(
    lines,
    (v) => v.length,
    (d) => d.type
  );

  for (const [language, count] of breakdown) {
    const proportion = count / lines.length;
    const formatted = d3.format(".1~%")(proportion);

    container.innerHTML += `
      <dt>${language}</dt>
      <dd>${count} lines (${formatted})</dd>
    `;
  }
}

function attachCircleEvents(selection) {
  selection
    .on("mouseenter", (event, commit) => {
      d3.select(event.currentTarget).style("fill-opacity", 1);
      renderTooltipContent(commit);
      updateTooltipVisibility(true);
      updateTooltipPosition(event);
    })
    .on("mousemove", (event) => {
      updateTooltipPosition(event);
    })
    .on("mouseleave", (event) => {
      d3.select(event.currentTarget).style("fill-opacity", 0.7);
      updateTooltipVisibility(false);
    });
}

function renderScatterPlot(initialCommits) {
  const width = 1000;
  const height = 600;
  const margin = { top: 20, right: 20, bottom: 45, left: 55 };

  const usableArea = {
    top: margin.top,
    right: width - margin.right,
    bottom: height - margin.bottom,
    left: margin.left,
    width: width - margin.left - margin.right,
    height: height - margin.top - margin.bottom,
  };

  d3.select("#chart").selectAll("*").remove();

  const svg = d3
    .select("#chart")
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("role", "img")
    .attr("aria-label", "Scatter plot of commits by date and time of day");

  xScale = d3
    .scaleTime()
    .domain(paddedDateDomain(initialCommits))
    .range([usableArea.left, usableArea.right])
    .nice();

  yScale = d3
    .scaleLinear()
    .domain([0, 24])
    .range([usableArea.bottom, usableArea.top]);

  svg
    .append("g")
    .attr("class", "gridlines")
    .attr("transform", `translate(${usableArea.left}, 0)`)
    .call(d3.axisLeft(yScale).tickFormat("").tickSize(-usableArea.width));

  svg
    .append("g")
    .attr("class", "x-axis")
    .attr("transform", `translate(0, ${usableArea.bottom})`)
    .call(d3.axisBottom(xScale));

  svg
    .append("g")
    .attr("class", "y-axis")
    .attr("transform", `translate(${usableArea.left}, 0)`)
    .call(
      d3
        .axisLeft(yScale)
        .tickFormat((d) => String(d % 24).padStart(2, "0") + ":00")
    );

  function brushed(event) {
    const selection = event.selection;

    d3.select("#chart")
      .selectAll("circle")
      .classed("selected", (d) => isCommitSelected(selection, d));

    renderSelectionCount(selection);
    renderLanguageBreakdown(selection);
  }

  svg.append("g").attr("class", "brush").call(d3.brush().on("start brush end", brushed));
  svg.append("g").attr("class", "dots");

  updateScatterPlot(initialCommits);
}

function updateScatterPlot(visibleCommits) {
  currentCommits = visibleCommits;

  const svg = d3.select("#chart").select("svg");
  if (svg.empty()) return;

  xScale.domain(paddedDateDomain(visibleCommits)).nice();

  const [minLines, maxLines] = d3.extent(visibleCommits, (d) => d.totalLines);
  const rScale = d3
    .scaleSqrt()
    .domain([minLines ?? 0, maxLines ?? 1])
    .range([3, 30]);

  svg.select("g.x-axis").call(d3.axisBottom(xScale));

  const sortedCommits = d3.sort(visibleCommits, (d) => -d.totalLines);

  const circles = svg
    .select("g.dots")
    .selectAll("circle")
    .data(sortedCommits, (d) => d.id)
    .join(
      (enter) =>
        enter
          .append("circle")
          .attr("cx", (d) => xScale(d.datetime))
          .attr("cy", (d) => yScale(d.hourFrac))
          .attr("r", 0)
          .attr("fill", "steelblue")
          .style("fill-opacity", 0.7)
          .call(attachCircleEvents),
      (update) => update,
      (exit) => exit.attr("r", 0).remove()
    );

  circles
    .attr("cx", (d) => xScale(d.datetime))
    .attr("cy", (d) => yScale(d.hourFrac))
    .attr("r", (d) => rScale(d.totalLines));

  svg.select("g.dots").raise();
  renderSelectionCount(null);
  document.getElementById("language-breakdown").innerHTML = "";
}

function updateFileDisplay(visibleCommits) {
  const lines = getVisibleLines(visibleCommits);

  const files = d3
    .groups(lines, (d) => d.file)
    .map(([name, lines]) => ({ name, lines }))
    .sort((a, b) => b.lines.length - a.lines.length);

  const filesContainer = d3
    .select("#files")
    .selectAll("div.file-row")
    .data(files, (d) => d.name)
    .join(
      (enter) => {
        const div = enter.append("div").attr("class", "file-row");
        div.append("dt").append("code");
        div.append("dd");
        return div;
      },
      (update) => update,
      (exit) => exit.remove()
    );

  filesContainer
    .select("dt > code")
    .html((d) => `${d.name}<br><small>${d.lines.length} lines</small>`);

  filesContainer
    .select("dd")
    .selectAll("div.loc")
    .data((d) => d.lines, (d) => `${d.commit}-${d.file}-${d.line}`)
    .join("div")
    .attr("class", "loc")
    .attr("style", (d) => `--color: ${languageColors(d.type)}`)
    .attr("title", (d) => `${d.file}, line ${d.line}, ${d.type}`);
}

function makeScrollySteps() {
  const story = d3.select("#scatter-story");
  story.selectAll("*").remove();

  const stepCount = Math.min(8, commits.length);
  const checkpoints = d3.range(stepCount).map((i) => {
    const index = stepCount === 1 ? 0 : Math.round((i * (commits.length - 1)) / (stepCount - 1));
    return commits[index];
  });

  story
    .selectAll(".step")
    .data(checkpoints, (d) => d.id)
    .join("div")
    .attr("class", "step")
    .html((d, i) => {
      const visibleCommits = commits.filter((commit) => commit.datetime <= d.datetime);
      const visibleLines = getVisibleLines(visibleCommits);
      const fileCount = d3.group(visibleLines, (line) => line.file).size;

      return `
        <p class="step-kicker">Step ${i + 1} of ${checkpoints.length}</p>
        <p>
          By ${d.datetime.toLocaleString("en", {
            dateStyle: "long",
            timeStyle: "short",
          })}, the project had
          <strong>${visibleCommits.length}</strong> visible commits and
          <strong>${visibleLines.length}</strong> lines across
          <strong>${fileCount}</strong> files.
        </p>
        <p>
          The chart updates to show the commits that existed by this point in the codebase.
        </p>
      `;
    });

  return checkpoints;
}

function updateToCommit(commit) {
  const visibleCommits = commits.filter((d) => d.datetime <= commit.datetime);

  updateScatterPlot(visibleCommits);
  updateFileDisplay(visibleCommits);
  renderCommitInfo(visibleCommits);
}

function setupScrollytelling(checkpoints) {
  if (scroller) scroller.destroy();

  scroller = scrollama();

  scroller
    .setup({
      container: "#scrolly-1",
      step: "#scrolly-1 .step",
      offset: 0.55,
    })
    .onStepEnter((response) => {
      d3.selectAll(".step").classed("is-active", false);
      d3.select(response.element).classed("is-active", true);
      updateToCommit(response.element.__data__);
    });

  window.addEventListener("resize", scroller.resize);

  if (checkpoints.length > 0) {
    d3.select(".step").classed("is-active", true);
    updateToCommit(checkpoints[0]);
  }
}

try {
  const data = await loadData();
  commits = processCommits(data);

  if (commits.length === 0) {
    throw new Error("No commits found in loc.csv.");
  }

  const checkpoints = makeScrollySteps();
  renderScatterPlot([checkpoints[0]]);
  setupScrollytelling(checkpoints);
} catch (error) {
  console.error(error);
  document.querySelector("#stats").innerHTML = `
    <p>
      Could not load <code>meta/loc.csv</code>. Run
      <code>npx elocuent -d . -o meta/loc.csv --spaces 2</code>
      from the repository root, then refresh this page.
    </p>
  `;
}
