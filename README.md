# Project Deadline Planner

A small browser page for keeping all your project deadlines in one place. Add the milestones for each project, tick them off when they're done, and see straight away what's late and what's due this week. Back up your plan to a file and restore it on another computer.

There is nothing to install and no account to create. The project is free and open-source under the [MIT License](LICENSE).

![Project Deadline Planner with fictional demo data](docs/screenshot.png)

## Example

You're running three client projects. For Demo: Lantern Books you add *Product photos from client* (due yesterday), *Store design to client* (in three days), and *Launch* (next month). The planner puts the photos under **Overdue**, the design under **Due in the next 7 days**, and the launch under **Later**. The **Projects** table shows each project's progress and next deadline. On Friday you click **Back up** and keep the file. On your laptop you click **Restore**, choose the file, and add the milestones.

## What it does

- Add milestones with a project, a title, a deadline, and notes. Edit or delete them.
- Tick milestones off. Completed ones move to **Done** with the date you finished them.
- Groups: Overdue, Due today, Due in the next 7 days, Later, and Done, with counts at the top.
- Filter by project, and a table of every project's progress and next deadline.
- Back up the whole plan to a `.json` file.
- Restore from a backup: add only the milestones you don't have, or replace your plan. The file is checked first and nothing changes if it's not valid.
- Undo the last change, deletion, restore, or demo load.

## Run it

You need a current desktop or mobile browser. You do not need an internet connection after downloading.

1. On the GitHub page, click **Code**, then **Download ZIP**.
2. Unzip the file and put the folder somewhere permanent, such as Documents.
3. Double-click `index.html`.

If you use Git:

```bash
git clone https://github.com/haitamyoyo830-cpu/project-deadline-planner.git
```

Then open `index.html` in the new folder.

To serve it instead, for example on a local network or to use the sample file button:

```bash
python3 -m http.server
```

Then open http://localhost:8000. 

## Try the demo data

Click **Load demo**. It loads milestones for three fictional projects, with dates relative to today, so every group has something in it. Click **Undo** straight after to go back to your own plan.

## Where your data lives

Your plan is saved in your browser's local storage, on your device, in plain text. Backups are files you download and keep yourself. The page makes no network requests.

## Limitations

- One person, one browser. Use backups to move a plan between computers. There is no live sync.
- No reminders or notifications. Open the page to see what's due.
- Dates only, no times of day.
- Clearing browser data deletes your plan. Back up regularly.

## Change it

It is plain HTML, CSS, and JavaScript with no build step and no dependencies. Edit a file and reload the page.

- `core.js`: dates, groups, project progress, validation, and backup files
- `app.js`: the milestone list, editing, and backup and restore
- `demo-data.js`: the fictional demo milestones
- `styles.css`: colors and layout

The optional tests need [Node.js](https://nodejs.org) 20 or newer. From the project folder:

```bash
node --test
```

## Release notes

### 2026-11-27

- First release: milestones with deadlines, due-soon groups, completion, project progress, backup and restore, demo data, and tests.

## License

Free and open-source under the [MIT License](LICENSE). You can use it for your own business, change it, and share it.
