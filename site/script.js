"use strict";

// 表示人数の初期値と選択上限（保存済みデータは各100人）
const DEFAULT_TOP_N = 5;
const MAX_TOP_N = 20;
let topN = DEFAULT_TOP_N;

const $ = id => document.getElementById(id);
let contests = [];
let sortKey = "contest";
let sortDirection = -1;

function dateText(value) {
	return value ? value.slice(0, 19).replace("T", " ") : "—";
}

function scoreText(value) {
	const n = BigInt(value);
	const abs = n < 0n ? -n : n;
	const fraction = (abs % 100n).toString().padStart(2, "0").replace(/0+$/, "");
	return (n < 0n ? "-" : "") + (abs / 100n).toLocaleString("en-US") + (fraction ? "." + fraction : "");
}

// 日時不明の成績は集計対象外。全員不明の場合は null。
function latestDate(contest) {
	let latest = null;
	for (const row of contest.rows.slice(0, topN)) {
		if (!row.estimated_at) continue;
		const timestamp = Date.parse(row.estimated_at);
		if (!Number.isFinite(timestamp)) continue;
		if (!latest || timestamp > latest.timestamp) {
			latest = { timestamp, value: row.estimated_at };
		}
	}
	return latest;
}

function contestNumber(contest) {
	return Number(contest.id.slice(3));
}

function compareContests(a, b) {
	const byNumber = contestNumber(a.contest) - contestNumber(b.contest);
	if (sortKey === "contest") return sortDirection * byNumber;
	// 日時不明のコンテストは昇順・降順とも末尾。
	if (!a.latest && b.latest) return 1;
	if (a.latest && !b.latest) return -1;
	if (a.latest && b.latest) {
		const difference = a.latest.timestamp - b.latest.timestamp;
		if (difference !== 0) return sortDirection * difference;
	}
	// 同日時ならコンテスト番号の降順。
	return -byNumber;
}

function sortableHeader(key, label) {
	const th = document.createElement("th");
	th.scope = "col";
	th.id = "sort-" + key;
	const button = document.createElement("button");
	button.type = "button";
	button.className = "sort-button";
	button.dataset.label = label;
	button.addEventListener("click", () => {
		if (sortKey === key) {
			sortDirection *= -1;
		} else {
			sortKey = key;
			sortDirection = -1;
		}
		renderOverview();
	});
	th.append(button);
	return th;
}

// OS のオーバーレイスクロールバーに依存しない固定スクロール操作欄。
function setupFixedScrollbar() {
	const table = $("overview-table");
	const wrap = table.parentElement;
	const scrollbar = document.createElement("div");
	scrollbar.className = "table-scroll-top";
	scrollbar.hidden = true;
	const slider = document.createElement("input");
	slider.type = "range";
	slider.min = "0";
	slider.max = "0";
	slider.step = "1";
	slider.value = "0";
	slider.setAttribute("aria-label", "表の横スクロール");
	scrollbar.append(slider);
	wrap.before(scrollbar);

	function resize() {
		const width = wrap.scrollWidth;
		const visible = wrap.clientWidth;
		const max = Math.max(0, width - visible);
		scrollbar.hidden = max === 0;
		slider.max = String(max);
		if (max > 0) {
			const thumbWidth = Math.max(36, Math.round(slider.clientWidth * visible / width));
			slider.style.setProperty("--thumb-width", thumbWidth + "px");
		}
		slider.value = String(Math.round(wrap.scrollLeft));
	}
	slider.addEventListener("input", () => {
		wrap.scrollLeft = Number(slider.value);
	});
	wrap.addEventListener("scroll", () => {
		slider.value = String(Math.round(wrap.scrollLeft));
	});
	const observer = new ResizeObserver(resize);
	observer.observe(wrap);
	observer.observe(table);
	resize();
}

function setupTopNSelector() {
	const controls = document.createElement("p");
	const label = document.createElement("label");
	label.textContent = "表示人数: ";
	const select = document.createElement("select");
	select.id = "top-n";
	for (let n = 1; n <= MAX_TOP_N; n++) {
		const option = document.createElement("option");
		option.value = String(n);
		option.textContent = n + "人";
		select.append(option);
	}
	select.value = String(topN);
	select.addEventListener("change", () => {
		const n = Number(select.value);
		if (!Number.isInteger(n) || n < 1 || n > MAX_TOP_N) return;
		topN = n;
		setupHeader();
		renderOverview();
	});
	label.append(select);
	controls.append(label);
	$("overview").prepend(controls);
}

function setupHeader() {
	const header = $("overview-header");
	const columns = document.createDocumentFragment();
	columns.append(sortableHeader("contest", "コンテスト"));
	for (let rank = 1; rank <= topN; rank++) {
		const th = document.createElement("th");
		th.scope = "col";
		th.textContent = String(rank);
		columns.append(th);
	}
	columns.append(sortableHeader("latest", "最新日時"));
	header.replaceChildren(columns);
}

function updateSortHeaders() {
	for (const key of ["contest", "latest"]) {
		const th = $("sort-" + key);
		const button = th.firstElementChild;
		const active = sortKey === key;
		if (active) {
			th.setAttribute("aria-sort", sortDirection === 1 ? "ascending" : "descending");
		} else {
			th.removeAttribute("aria-sort");
		}
		const indicator = document.createElement("span");
		indicator.setAttribute("aria-hidden", "true");
		indicator.textContent = active ? (sortDirection === 1 ? " ▲" : " ▼") : " ▲▼";
		if (!active) indicator.style.color = "var(--muted)";
		button.replaceChildren(button.dataset.label, indicator);
	}
}

function renderOverview() {
	updateSortHeaders();
	const fragment = document.createDocumentFragment();
	for (const { contest, latest } of contests.map(contest => ({ contest, latest: latestDate(contest) })).sort(compareContests)) {
		const tr = document.createElement("tr");
		const th = document.createElement("th");
		th.scope = "row";
		const link = document.createElement("a");
		link.textContent = contest.id.toUpperCase();
		link.title = contest.title;
		link.href = "https://atcoder.jp/contests/" + encodeURIComponent(contest.id) + "/standings" + (contest.source === "extended" ? "/extended?showAllUsers=true" : "");
		link.target = "_blank";
		link.rel = "noopener noreferrer";
		th.append(link);
		if (contest.source !== "extended") {
			const note = document.createElement("span");
			note.className = "source-note";
			note.textContent = "本番順位表";
			th.append(note);
		}
		tr.append(th);
		for (let rank = 1; rank <= topN; rank++) {
			const td = document.createElement("td");
			const row = contest.rows[rank - 1];
			if (!row) {
				td.textContent = "—";
			} else {
				const entry = document.createElement("div");
				entry.className = "entry";
				const user = document.createElement("a");
				user.textContent = row.user;
				user.href = "https://atcoder.jp/users/" + encodeURIComponent(row.user);
				user.target = "_blank";
				user.rel = "noopener noreferrer";
				const score = document.createElement("span");
				score.className = "score";
				score.textContent = scoreText(row.score100);
				const time = document.createElement("time");
				time.textContent = dateText(row.estimated_at);
				if (row.estimated_at) time.dateTime = row.estimated_at;
				entry.append(user, score, time);
				td.append(entry);
			}
			tr.append(td);
		}
		const latestCell = document.createElement("td");
		latestCell.className = "latest-date";
		const time = document.createElement("time");
		time.textContent = dateText(latest?.value);
		if (latest) time.dateTime = latest.value;
		latestCell.append(time);
		tr.append(latestCell);
		fragment.append(tr);
	}
	$("overview-rows").replaceChildren(fragment);
	$("notice").hidden = true;
	$("overview").hidden = false;
}

async function load() {
	try {
		const response = await fetch("./data/standings.json", {cache: "no-cache"});
		if (!response.ok) throw new Error("HTTP " + response.status);
		const data = await response.json();
		contests = data.contests;
		$("updated").textContent = data.updated_at ? "最終更新: " + dateText(data.updated_at) + " JST" : "未更新";
		if (!contests.length) {
			$("notice").textContent = "まだ取得済みデータがありません。GitHub Actions または update.py で初回更新してください。";
			return;
		}
		setupTopNSelector();
		setupHeader();
		renderOverview();
		setupFixedScrollbar();
	} catch (error) {
		$("notice").textContent = "データの読み込みに失敗しました: " + error.message;
	}
}

load();
