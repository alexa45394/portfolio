import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm";
import scrollama from "https://cdn.jsdelivr.net/npm/scrollama@3.2.0/+esm";

const REPO_URL = "https://github.com/alexa45394/portfolio";

let rawData = [];
let commits = [];
let filteredCommits = [];
let xScale;
let yScale;
let brushBehavior;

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

function visibleLines(visibleCommits) {
  return visibleCommits.flatMap((d) => d.lines);
}

function renderCommitInfo(data, visibleCommits) {
  const stats = d3.select("#stats");
  stats.selectAll("*").remove();

  if (!data.length || !visibleCommits.length) {
    stats.append("p").text("No commits visible yet.");
    return;
  }

  const files = d3.rollups(
    data,
    (v) => v.length,
    (d) => d.file
  );

  const longestFile = d3.greatest(files, (d) => d[1]);

  const statsData = [
    ["Commits", visibleCommits.length],
    ["Files", files.length],
    ["Total LOC", data.length],
    ["Max depth", d3.max(data, (d) => d.depth)],
    ["Longest line", d3.max(data, (d) => d.length)],
    ["Max lines", longestFile?.[1] ?? 0],
  ];

  const dl = stats.append("dl").attr("class", "stats");

  for (const [label, value] of statsData) {
    dl.append("dt").html(
      label === "Total LOC"
        ? 'Total <abbr title="Lines of code">LOC</abbr>'
        : label
    );
    dl.append("dd").text(value);
  }
}

function renderTooltipContent(commit) {
  if (!commit) return;

  const link = document.getElementById("commit-link");
  const date = document.getElementById("commit-date");
  const time = document.getElementById("commit-tooltip-time");
  const author = document.getElementById("commit-author");
  const lines = document.getElementById("commit-lines");

  link.href = commit.url;
  link.textContent = commit.id.slice(0, 7);

  date.textContent = commit.datetime.toLocaleString("en", {
    dateStyle: "full",
  });

  time.textContent = commit.datetime.toLocaleString("en", {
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

function isCommitSelected(selection, commit) {
  if (!selection) return false;

  const [[x0, y0], [x1, y1]] = selection;
  const x = xScale(commit.datetime);
  const y = yScale(commit.hourFrac);

  return x >= x0 && x <= x1 && y >= y0 && y <= y1;
}

function renderSelectionCount(selection) {
  const selectedCommits = selection
    ? filteredCommits.filter((d) => isCommitSelected(selection, d))
    : [];

  const countElement = document.querySelector("#selection-count");
  countElement.textContent = `${selectedCommits.length || "No"} commits selected`;

  return selectedCommits;
}

function renderLanguageBreakdown(selection) {
  const selectedCommits = selection
    ? filteredCommits.filter((d) => isCommitSelected(selection, d))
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

function renderScatterPlot(visibleCommits) {
  const width = 1000;
  const height = 520;
  const margin = { top: 20, right: 20, bottom: 40, left: 52 };

  const usableArea = {
    top: margin.top,
    right: width - margin.right,
    bottom: height - margin.bottom,
    left: margin.left,
    width: width - margin.left - margin.right,
    height: height - margin.top - margin.bottom,
  };

  const svg = d3
    .select("#chart")
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .style("overflow", "visible");

  xScale = d3
    .scaleTime()
    .domain(d3.extent(visibleCommits, (d) => d.datetime))
    .range([usableArea.left, usableArea.right])
    .nice();

  yScale = d3
    .scaleLinear()
    .domain([0, 24])
    .range([usableArea.bottom, usableArea.top]);

  const gridlines = svg
    .append("g")
    .attr("class", "gridlines")
    .attr("transform", `translate(${usableArea.left}, 0)`);

  gridlines.call(
    d3.axisLeft(yScale).tickFormat("").tickSize(-usableArea.width)
  );

  svg
    .append("g")
    .attr("class", "x-axis")
    .attr("transform", `translate(0, ${usableArea.bottom})`);

  svg
    .append("g")
    .attr("class", "y-axis")
    .attr("transform", `translate(${usableArea.left}, 0)`)
    .call(
      d3
        .axisLeft(yScale)
        .tickFormat((d) => String(d % 24).padStart(2, "0") + ":00")
    );

  svg.append("g").attr("class", "dots");
  svg.append("g").attr("class", "brush");

  brushBehavior = d3
    .brush()
    .extent([
      [usableArea.left, usableArea.top],
      [usableArea.right, usableArea.bottom],
    ])
    .on("start brush end", brushed);

  function brushed(event) {
    const selection = event.selection;

    d3.select("#chart")
      .selectAll("circle")
      .classed("selected", (d) => isCommitSelected(selection, d));

    renderSelectionCount(selection);
    renderLanguageBreakdown(selection);
  }

  updateScatterPlot(visibleCommits);
}

function updateScatterPlot(visibleCommits) {
  if (!visibleCommits.length) return;

  const width = 1000;
  const height = 520;
  const margin = { top: 20, right: 20, bottom: 40, left: 52 };

  const usableArea = {
    top: margin.top,
    right: width - margin.right,
    bottom: height - margin.bottom,
    left: margin.left,
    width: width - margin.left - margin.right,
    height: height - margin.top - margin.bottom,
  };

  const svg = d3.select("#chart").select("svg");

  xScale.domain(d3.extent(visibleCommits, (d) => d.datetime)).nice();

  const [minLines, maxLines] = d3.extent(visibleCommits, (d) => d.totalLines);
  const rScale = d3
    .scaleSqrt()
    .domain([minLines ?? 1, maxLines ?? 1])
    .range([3, 30]);

  svg
    .select("g.x-axis")
    .call(d3.axisBottom(xScale).ticks(6));

  const sortedCommits = d3.sort(visibleCommits, (d) => -d.totalLines);

  svg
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
          .style("fill-opacity", 0.7),
      (update) => update,
      (exit) => exit.remove()
    )
    .attr("cx", (d) => xScale(d.datetime))
    .attr("cy", (d) => yScale(d.hourFrac))
    .attr("r", (d) => rScale(d.totalLines))
    .attr("fill", "steelblue")
    .style("fill-opacity", 0.7)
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

  svg.select("g.brush").call(brushBehavior);

  svg.select("g.dots").raise();
  renderSelectionCount(null);
  renderLanguageBreakdown(null);
}

function updateFileDisplay(visibleCommits) {
  const lines = visibleLines(visibleCommits);

  const files = d3
    .groups(lines, (d) => d.file)
    .map(([name, lines]) => ({ name, lines }))
    .sort((a, b) => b.lines.length - a.lines.length);

  const colors = d3.scaleOrdinal(d3.schemeTableau10);

  const filesContainer = d3
    .select("#files")
    .selectAll("div")
    .data(files, (d) => d.name)
    .join(
      (enter) =>
        enter.append("div").call((div) => {
          div.append("dt").append("code");
          div.append("dd");
        }),
      (update) => update,
      (exit) => exit.remove()
    );

  filesContainer
    .select("dt > code")
    .html((d) => `${d.name}<br><small>${d.lines.length} lines</small>`);

  filesContainer
    .select("dd")
    .selectAll("div")
    .data((d) => d.lines)
    .join("div")
    .attr("class", "loc")
    .attr("style", (d) => `--color: ${colors(d.type)}`);
}

function updateEverything(nextCommits, options = {}) {
  filteredCommits = nextCommits.length ? nextCommits : commits.slice(0, 1);
  const lines = visibleLines(filteredCommits);

  renderCommitInfo(lines, filteredCommits);
  updateFileDisplay(filteredCommits);
  updateScatterPlot(filteredCommits);

  if (options.updateSlider !== false) {
    updateSliderFromDate(filteredCommits.at(-1).datetime);
  }
}

function updateSliderFromDate(date) {
  const slider = document.getElementById("commit-progress");
  const timeOutput = document.getElementById("commit-current-time");

  const timeScale = d3
    .scaleTime()
    .domain(d3.extent(commits, (d) => d.datetime))
    .range([0, 100]);

  slider.value = timeScale(date);
  timeOutput.textContent = date.toLocaleString("en", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

function setupSlider() {
  const slider = document.getElementById("commit-progress");
  const timeOutput = document.getElementById("commit-current-time");

  const timeScale = d3
    .scaleTime()
    .domain(d3.extent(commits, (d) => d.datetime))
    .range([0, 100]);

  function onSliderInput() {
    const commitMaxTime = timeScale.invert(Number(slider.value));

    timeOutput.textContent = commitMaxTime.toLocaleString("en", {
      dateStyle: "long",
      timeStyle: "short",
    });

    const nextCommits = commits.filter((d) => d.datetime <= commitMaxTime);
    updateEverything(nextCommits, { updateSlider: false });
  }

  slider.addEventListener("input", onSliderInput);
  onSliderInput();
}

function setupScrollytelling() {
  const stepCount = Math.min(8, commits.length);
  const stepCommits = Array.from({ length: stepCount }, (_, i) => {
    const index = stepCount === 1 ? 0 : Math.round((i * (commits.length - 1)) / (stepCount - 1));
    return commits[index];
  });

  const uniqueStepCommits = Array.from(
    new Map(stepCommits.map((commit) => [commit.id, commit])).values()
  );

  d3.select("#scatter-story")
    .selectAll(".step")
    .data(uniqueStepCommits, (d) => d.id)
    .join("div")
    .attr("class", "step")
    .html((d, i) => {
      const visible = commits.filter((commit) => commit.datetime <= d.datetime);
      const lines = visibleLines(visible);
      const fileCount = d3.group(lines, (line) => line.file).size;

      return `
        <p class="step-label">Step ${i + 1} of ${uniqueStepCommits.length}</p>
        <p>
          By ${d.datetime.toLocaleString("en", {
            dateStyle: "long",
            timeStyle: "short",
          })}, the project had <strong>${visible.length}</strong> visible commits and
          <strong>${lines.length}</strong> lines across <strong>${fileCount}</strong> files.
        </p>
        <p>
          The chart updates to show the commits that existed by this point in the codebase.
        </p>
      `;
    });

  function onStepEnter(response) {
    const commit = response.element.__data__;
    const nextCommits = commits.filter((d) => d.datetime <= commit.datetime);

    document
      .querySelectorAll("#scatter-story .step")
      .forEach((step) => step.classList.remove("is-active"));
    response.element.classList.add("is-active");

    updateEverything(nextCommits);
  }

  scrollama()
    .setup({
      container: "#scrolly-1",
      step: "#scrolly-1 .step",
      offset: 0.55,
    })
    .onStepEnter(onStepEnter);
}

try {
  rawData = await loadData();
  commits = processCommits(rawData);

  if (!commits.length) {
    throw new Error("No commits found in loc.csv");
  }

  filteredCommits = commits.slice();

  renderScatterPlot(filteredCommits);
  setupSlider();
  setupScrollytelling();
  updateEverything(filteredCommits);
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
