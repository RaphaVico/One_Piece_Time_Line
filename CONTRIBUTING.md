# How to Contribute to the Timeline (Branches Manual)

Welcome to the One Piece Timeline project! 
This guide explains in a simple way how you can add new story arcs, character journeys, and branch plotlines using our JSON-based system.

All our historical database is centralized in a single file: **`data/timeline.json`**. 

---

## 1. How do I set the identity for a new Branch?
At the top of the JSON file, there is a `settings.branches` block. Every time you want to create a journey for a new pirate crew or parallel faction, declare its setup here first:

```json
"settings": {
  "branches": {
    "main": {
      "color": "#D70000",
      "name": "Straw Hat Pirates"
    },
    "branch-kid": {
      "color": "#dc2626",
      "name": "Kid Pirates"
    }
  }
}
```

## 2. How do I create a new Event?
Below the color settings, there is an array called `events`. Every event in the timeline is dictated by an object following this basic structure:

```json
{
  "id": "evt-wano-01",
  "title": "Arrival in Wano",
  "branch": "main",
  "chapter": "909",
  "episode": "891",
  "location": "Wano Country",
  "description": "Zoro is framed for murders in the Flower Capital.",
  "wikiLink": "https://onepiece.fandom.com/wiki/Wano_Country_Arc"
}
```

### Key Rules:
* **id**: (String) Must be a strictly UNIQUE identifier (e.g., `"evt-100"`).
* **title**: (String) The card's title.
* **branch**: (String) The branch line it belongs to (needs to be previously declared in `settings.branches`).
* **chapter / episode / location**: (String) Metadata mapping where the story occurred.
* **wikiLink**: (Optional) Inserts a button in the card for the official Wiki link focusing on that event/character.

---

## 3. Chronological Order & Unknown Dates
The temporal logic of the engine relies **purely on the array index order (from top to bottom)**. 
- The fields `"chapter"` and `"episode"` are **100% decorative**. They only exist to render subtitles on the cards and do not mathematically sort the timeline.
- **What if I don't know the exact date?** Simple! The engine just requires relative positioning. If you know event A happened before event B, just place event A's JSON block above event B's JSON block anywhere in the array. The visual "gravity" will perfectly handle the distance!

---

## 4. Branches Behavior (The Algorithm Magic)

Our visual engine draws the SVG links based on how the subplot integrates with the main plot. You can control this behavior using two optional keys inside your event object:

### A) Branching Event (Creating a Sub-plot)
If a character or squad separates from the main group, add the `"parentBranch"` key. 
The system will dynamically draw an "S-Curve", tracing a brand new line starting evenly from the parent group.

```json
{
  "id": "evt-sanji-flee",
  "branch": "branch-sanji",
  "parentBranch": "main" // ← A curve will branch out from 'main' to generate 'branch-sanji'!
}
```

### B) Integration Event (Merging / Reuniting)
When the subplot or character returns to the crew (or forms an alliance), include `"mergeTo"`. The visual curve will spawn out of this card diving straight back into the target branch's next event!

```json
{
  "id": "evt-sanji-returns",
  "branch": "branch-sanji",
  "mergeTo": "main" // ← A curve will leap from this card merging the branch back into 'main'
}
```

### C) Loose Ends (Loose Branches)
Characters that already exist in the world operating in the shadows without ever crossing paths with the main storyline before. 
To create them, strictly declare the event assigning a unique branch **without** using `parentBranch` (as was the case with the Punk Hazard arc meeting Trafalgar Law). 

It will instantly appear in the grid fully isolated and, whenever appropriate, you can subsequently apply `"mergeTo": "main"` directly down the road to align them with the main protagonists!

---

💡 **Performance Tip:** You don't need to modify **anything** inside the `app.js` or `styles.css` engine manually. As long as you input the objects inside the JSON array chronologically (from top to bottom), all margins, alignments, grids, SVG paths, and links are dynamically injected by the frontend Engine.
