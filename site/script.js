"use strict";

const $ = id => document.getElementById(id);
let contests = [];

function dateText(value) {
	return value ? value.slice(0, 19).replace("T", " ") : "—";
}

function scoreText(value) {
	const n = BigInt(value);
	const abs = n < 0n ? -n : n;
	const fraction = (abs % 100n).toString().padStart(2, "0").replace(/0+$/, "");
	return (n < 0n ? "-" : "") + (abs / 100n).toLocaleString("en-US") + (fraction ? "." + fraction : "");
}

function cell(tr, value, numeric = false) {
	const td = document.createElement("td");
	if (numeric) td.className = "num";
	td.textContent = value;
	tr.append(td);
	return td;
}

function render() {
	const index = $("contest").selectedIndex;
	const contest = contests[index];
	if (!contest) return;
	$("prev").disabled = index === 0;
	$("next").disabled = index === contests.length - 1;
	$("title").textContent = contest.id.toUpperCase() + " — " + contest.title;
	const source = contest.source === "extended" ? "延長戦順位表" : "本番順位表（延長戦取得不可）";
	$("details").textContent = source + " / 開催: " + dateText(contest.start) + " / 取得: " + dateText(contest.fetched_at);
	$("official").href = "https://atcoder.jp/contests/" + encodeURIComponent(contest.id) + "/standings" + (contest.source === "extended" ? "/extended?showAllUsers=true" : "");
	const query = $("search").value.trim().toLowerCase();
	const matching = contest.rows.filter(row => row.user.toLowerCase().includes(query));
	const visible = matching.slice(0, Number($("limit").value));
	const fragment = document.createDocumentFragment();
	for (const row of visible) {
		const tr = document.createElement("tr");
		cell(tr, row.rank, true);
		const td = cell(tr, "");
		const link = document.createElement("a");
		link.textContent = row.user;
		link.href = "https://atcoder.jp/users/" + encodeURIComponent(row.user);
		link.target = "_blank";
		link.rel = "noopener noreferrer";
		td.append(link);
		cell(tr, scoreText(row.score100), true);
		cell(tr, dateText(row.estimated_at));
		fragment.append(tr);
	}
	$("rows").replaceChildren(fragment);
	$("count").textContent = visible.length + " / " + matching.length + " 件（保存済み " + contest.rows.length + " 件）";
	$("notice").hidden = visible.length !== 0;
	$("notice").textContent = visible.length ? "" : "該当する成績がありません。";
	$("results").hidden = false;
	const url = new URL(location.href);
	url.searchParams.set("contest", contest.id);
	history.replaceState(null, "", url);
}

function renderOverview() {
	const fragment = document.createDocumentFragment();
	for (const contest of [...contests].sort((a, b) => Number(b.id.slice(3)) - Number(a.id.slice(3)))) {
		const tr = document.createElement("tr");
		const th = document.createElement("th");
		th.scope = "row";
		const link = document.createElement("a");
		link.textContent = contest.id.toUpperCase();
		link.title = contest.title;
		link.href = "./?contest=" + encodeURIComponent(contest.id);
		th.append(link);
		if (contest.source !== "extended") {
			const note = document.createElement("span");
			note.className = "source-note";
			note.textContent = "本番順位表";
			th.append(note);
		}
		tr.append(th);
		for (let rank = 1; rank <= 5; rank++) {
			const td = document.createElement("td");
			const entries = contest.rows.filter(row => row.rank === rank);
			if (!entries.length) td.textContent = "—";
			for (const row of entries) {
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
		for (const contest of contests) {
			const option = document.createElement("option");
			option.value = contest.id;
			option.textContent = contest.id.toUpperCase() + " — " + contest.title;
			$("contest").append(option);
		}
		const initial = new URLSearchParams(location.search).get("contest");
		if (contests.some(c => c.id === initial)) {
			$("contest").value = initial;
			$("contest").disabled = false;
			$("detail-controls").hidden = false;
			$("back").hidden = false;
			render();
		} else {
			renderOverview();
		}
	} catch (error) {
		$("notice").textContent = "データの読み込みに失敗しました: " + error.message;
	}
}

$("contest").addEventListener("change", render);
$("search").addEventListener("input", render);
$("limit").addEventListener("change", render);
$("prev").addEventListener("click", () => { $("contest").selectedIndex--; render(); });
$("next").addEventListener("click", () => { $("contest").selectedIndex++; render(); });
load();
