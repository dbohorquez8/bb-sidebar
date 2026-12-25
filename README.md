# BB Sidebar (our fork)

A fork of [yusuf8834/bb-sidebar](https://github.com/yusuf8834/bb-sidebar), the stable thread list for [bb](https://github.com/get-bb/bb).

**Why a fork:** we run many agent threads at once. The sidebar should say which thread needs you, and what each of the others is doing, without opening any of them.

<img src="docs/screenshots/fork/sidebar.png" width="320" alt="The sidebar with six invented threads: Needs you, an orchestrator with a question, Building 2 / 5, Waiting on a command, Done, Failed">

The installed plugin drew every picture here, in our dark theme, from invented data: projects, threads, machines and numbers.

> Forked from upstream commit [`b7ba952`](https://github.com/yusuf8834/bb-sidebar/commit/b7ba952), shortly after 0.2.34. Later upstream releases are not merged here.

## What this fork changes

### Status words

Each card says what the thread is doing, and for how long.

<img src="docs/screenshots/fork/statuses.png" width="320" alt="Seven common statuses: Needs you, Building, Waiting, Check?, Failed, Done, Finalized">

| Word | Meaning |
|---|---|
| **Needs you** | It asked you something or needs an approval. Stays until you answer. |
| **Working**, or a stage such as **Building 2 / 5** | A turn is running. |
| **Waiting** | Its turn ended, but work continues, or its reply says so. The card names what still runs when bb can see it. |
| **Check?** | Its turn ended, and the work it waits on has been silent for 40 minutes. |
| **Failed** | The last turn failed. |
| **Done** | Finished, and you have not read it. |
| **Finalized** | Closed for good. |

Only **Needs you** and an unread **Done** get a filled badge.

Less common words are **Stopped**, **Wrapped** and **Handed over**. Child threads can also show **Asking**, **Approval**, **Landed** or **Verified**.

**Where the words come from:**

- **bb:** running turns, questions, failures and background work.
- **Reply markers:** a line in the agent's reply, such as `**Needs You**`. To edit the markers, first choose **Install example rules** in the **Attention** settings.
- **A status file (optional):** `.claude/status/<thread-id>.md` in the thread's workspace. Stages and counts need it.

### More on each card

- **Ticket chip:** the ticket id, read from the title, branch or worktree name. To turn it on, choose **Install example rules** in the **Attention** settings, then set your ticket prefixes.
- **Model:** a short name beside the provider logo. `O5.6` is Opus 5.6.
- **Context used:** a percentage. The color follows a soft limit: 250k tokens, or the context-ring plugin's setting. Orange from 75% of it, red at it.
- **Background tasks:** one count for agents, commands and workflows.
- **Worktree:** the card shows the worktree name in place of the branch.
- **Open card:** the only card with a solid fill.

### Orchestrator cards

A thread that runs a group of tickets shows the whole group.

<img src="docs/screenshots/fork/lane.png" width="320" alt="Orchestrator card with a progress bar, a question on its own line, and five child threads with their status">

- One bar segment per ticket, colored by status, with a done count.
- When it needs you, the question gets its own line.
- Hover over the bar to see every ticket. Tickets not started show only their id.

<img src="docs/screenshots/fork/lane-tooltip.png" width="430" alt="Hovering over the bar lists seven tickets, colored by status">

This card needs the records our orchestrator writes in `~/.local/state/orchestrate`. Without them, the thread shows a normal card.

### Automatic archive

Settled threads are archived in bb after 7 days, with their child threads.

<img src="docs/screenshots/fork/shelves.png" width="320" alt="Settled shelf with a thread marked unsaved work, and an open Archived shelf below it">

- A thread with unsaved or unmerged work stays, and a label says why.
- A new **Archived** shelf keeps old threads within reach.
- Threads of a stopped or queued ticket group are never settled or archived automatically.

This is **on by default**. Turn it off in **Thread behavior**:

<img src="docs/screenshots/fork/settings-archive.png" width="600" alt="Archive settled threads setting, on, after 7 days">

### Sounds

A short sound when a thread needs you, fails or finishes. Off by default.

<img src="docs/screenshots/fork/settings-sounds.png" width="600" alt="Sounds settings: theme, one sound for Needs you, one for Done, volume">

- 24 sounds, themes, volume and previews.
- One window plays each sound, even with several open.
- Child threads stay silent.

### Attention settings

Change the time before **Check?**, the reply markers and the ticket prefixes. On a new install, choose **Install example rules** first.

<img src="docs/screenshots/fork/settings-attention.png" width="600" alt="Attention settings: silence threshold and three rule sets that can be edited, removed or switched off">

### Machines

The first section of the settings page has one row per machine: click its icon to choose another, so you can see where a
thread runs, or its name to rename it. The name is the one in BB, so BB's own screens show it too. **Add machine** opens
BB's Settings > Machines. With the Engine Room plugin, a server it reads over SSH has a row too.

<img src="docs/screenshots/fork/settings-machines.png" width="600" alt="Machines settings: Add machine, one row per machine with its icon, name and connection, and the default icon">

### Smaller changes

- **Taskbar badge:** the bb desktop app posts one silent notification per thread that needs you. Desktops that count notifications show the number on the app icon.
- **After `/clear`:** a reused thread gets a new title from your next prompt, unless that prompt continues the old work.
- **Child threads:** a recent failure you have not opened shows **Failed**. A child of a hidden thread sits under its nearest visible parent. Newest first by default.
- **Working shelf** (experimental, off by default): a thread whose reply says it needs you stays out of it.
- **On hover:** the status stays visible beside the snooze and settle buttons.
- **Look:** larger project icons, and a plugin icon of its own.

<details>
<summary>Changes you do not see</summary>

- Cards update on changes, plus a 10-second check while the window is visible.
- The model name updates when a thread changes model.
- Dependency updates for security.
- Tests for the features above.

</details>

## What comes from upstream

- Manual ordering plus Recent activity, Date created, and Project sort modes
- Subtle project grouping for projects with multiple active threads
- Pinned, Active, Inactive, Snoozed, Parked, and Settled shelves
- Project filtering
- Optional project colors with per-project color selection
- Automatic project icons with custom overrides
- Expandable child-thread indicators with running and attention states
- Live status, branch, pull request, and provider details
- Workspace port discovery, hover-card details, and optional browser links
- A Clean button in Settled that closes live terminals and verified thread-owned ports, while protecting Active and Working threads
- Configurable inactive-thread and automatic cleanup rules
- Native bb navigation, split, rename, archive, and delete flows
- Project submenu on thread cards for settings, rename, local paths, and removal
- Regenerate a title from your last three messages; missing titles are retried once

**Park** a thread while you wait on someone else, and **Resume** it when ready. Parked threads have no timer and are excluded from automatic cleanup. New activity brings them back to Active.

**Parent**, in a thread's context menu, sets or removes the thread's parent within the same project.

## Install

```sh
bb plugin install git:https://github.com/dbohorquez8/bb-sidebar.git
```

Then choose **BB Sidebar** under **Settings > Appearance > Sidebar**.

This fork and upstream share the plugin id `bb-sidebar`, so only one can be installed. To switch, remove the other one first. Removing a plugin deletes its settings, so note them before you do:

```sh
bb plugin remove bb-sidebar
```

## Development

```sh
npm install
npm run build
bb plugin install path:. --yes
```

If the plugin is already installed from GitHub, remove it before the last command.

## Credits

This is a fork of [BB Sidebar](https://github.com/yusuf8834/bb-sidebar) by [@yusuf8834](https://github.com/yusuf8834), released under the MIT License. See [LICENSE](LICENSE).

- **[bb-plugin-t3sidebar](https://github.com/SawyerHood/bb-plugin-t3sidebar):** this project includes code adapted from it. Its MIT copyright notice remains in [LICENSE](LICENSE).
- **[T3 Code](https://github.com/pingdotgg/t3code):** directly inspired the sidebar design and interactions. Also MIT.
- **[Chime](https://github.com/gtramontina/bb-plugin-chime):** the sounds in this fork are ported from it. Also MIT.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for details.

### Upstream contributors

- [@a-kras](https://github.com/a-kras): Child threads settings, sorting, and provider icons ([#3](https://github.com/yusuf8834/bb-sidebar/pull/3)); pinned order, animated reordering, child-thread drag and drop, and full thread trees ([#6](https://github.com/yusuf8834/bb-sidebar/pull/6))
- [@amrtawfik160](https://github.com/amrtawfik160): pull-request lookups only for visible rows ([#5](https://github.com/yusuf8834/bb-sidebar/pull/5))
- [@banjerluke](https://github.com/banjerluke): row and card actions on touch devices ([#2](https://github.com/yusuf8834/bb-sidebar/pull/2))
- [@elianiva](https://github.com/elianiva): bounded browser storage and quota-error recovery ([#1](https://github.com/yusuf8834/bb-sidebar/pull/1))
