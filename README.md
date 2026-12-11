# Token Variant Art — Averis Folders

A modified distribution of [Aedif's Token Variant Art 6.1.3](https://github.com/Aedif/TokenVariants/tree/6.1.3), for Foundry VTT v13. Original code and assets are credited to Aedif; this repository contains the folder extension and reproducible packaging workflow. GPL-3.0.

## Installation
Install with the manifest URL (once the latest release is published):
https://raw.githubusercontent.com/Daikaze/Variant-art-NeW/main/module.json

Keep a backup before updating. This replaces token-variants, retaining its original module ID, configuration and flags. lib-wrapper is required. Do not install alongside the upstream version. A runtime test in Foundry is still required.

## Folders
Open the existing TVA token HUD. Use + to create a folder, select Unfiled or All tokens, drag an image onto a folder or click Move tokens and select an image. Rename and Delete appear within custom folders. Deleting folders does not delete image files. Folder flags are saved on the world Actor. Only owners and GMs can manage folders. Original image permissions and switching are retained. The folders organize existing available variants, not physical files.

## Source and build
The original corresponding source is pinned at https://github.com/Aedif/TokenVariants/tree/6.1.3 (including its build configuration); the extension source is averis-folders.js and averis-folders.css. GitHub Actions downloads the original published distribution, adds the extension and patched manifest, and publishes a zip. See LICENSE.

## 6.1.5
Two-pane dark HUD layout, scrollable folder sidebar and image grid, full-opacity thumbnails, compact icon controls and local filename filtering. Existing actor folder data is preserved.

## 6.1.6
Fixed compressed/overlapping token rows using definite 80px grid tracks and bounded thumbnails. Folder and search behavior is unchanged.

## 6.1.7
Import Folder in the HUD toolbar: select a Foundry File Picker directory and import all supported image/video files directly into the selected actor folder (or create one from All tokens/Unfiled). Imported variants are persisted on the actor and available to authorized HUD users. No files are copied or deleted; nested directories are not traversed. The build patches the pinned upstream source using patch-upstream.py and rebuilds the bundle.

## 6.1.8
Keep the token browser open during folder moves, including actor-update HUD rerenders. Move mode uses an inline destination selector and stays active for repeated moves; click × to finish. Drag events are isolated from the canvas. Folder, search and scroll state are restored on move.

## 6.1.9
Delete tokens using the trash icon in the HUD toolbar. Click a thumbnail and confirm; the image and its aliases are removed from this actor's folder browser, including All tokens, without deleting the source file, scene token, or any other actor's variants. Imported entries and folder assignments are removed; actor-local exclusions prevent search-derived variants from reappearing in this browser. Re-import the source folder to restore its excluded images. Only GMs and actor owners may delete variants. The browser uses the same restoration logic as folder moves.

## 6.1.10
Import Folder now opens a native resizable image picker after selecting a physical folder. Nothing is selected initially. Click thumbnails to toggle individual files; search, select/deselect visible results, select all, or clear. Selections persist across search filters. Add selected imports only the confirmed files; cancel/close never changes actor data. The existing destination folder behavior and actor/import permissions are preserved. Files are not copied or deleted. No live Foundry runtime test has been performed.

## 6.1.11
A full-width Add Selected Art button is visible below the HUD browser heading for actor owners and GMs. It is disabled with an explanation if the role lacks existing import permission. The selective importer remains unchanged. Versioned extension assets avoid stale browser caches. Foundry runtime testing is still needed.

## 6.1.12
Add Selected Art now opens an integrated folder and thumbnail browser directly, instead of an image-hiding folder-only FilePicker. Navigate directories, enter paths, switch User Data/Core Data, and select any number of media files in the current folder. A native image browser remains available to select a directory on other storage sources. Unrestricted browse plus image/video fallback, explicit errors and file counts. Changing folders clears selection; cancel never imports. Original actor flags and permission rules remain. No live Foundry runtime test.
