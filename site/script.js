"use strict";

// 表示する上位ユーザー数（保存済みデータは各100人）
const TOP_N = 5;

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

function renderOverview() {
	const header = $("overview-header");
	const columns = document.createDocumentFragment();
	for (let rank = 1; rank <= TOP_N; rank++) {
		const th = document.createElement("th");
		th.scope = "col";
		th.textContent = String(rank);
		columns.append(th);
	}
	header.replaceChildren(header.firstElementChild, columns);

	const fragment = document.createDocumentFragment();
	for (const contest of [...contests].sort((a, b) => Number(b.id.slice(3)) - Number(a.id.slice(3)))) {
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
		for (let rank = 1; rank <= TOP_N; rank++) {
			const td = document.createElement("td");
			const row = contest.rows[rank - 1];
			if (!row) {
				td.textContent = "—";
			} else {
				const entry = document.createElement("div");
				entry.className = "entry";
				const user = document.createElement("span");
				user.textContent = row.user;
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
		renderOverview();
	} catch (error) {
		$("notice").textContent = "データの読み込みに失敗しました: " + error.message;
	}
}

load();
