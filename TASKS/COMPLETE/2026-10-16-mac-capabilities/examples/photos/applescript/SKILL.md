---
name: applescript
description: Use when inspecting or automating Photos (mac:com.apple.Photos) through its published AppleScript interface. Read the linked scripting dictionary for exact terminology and arguments.
---

# Photos AppleScript

Environment: `mac:com.apple.Photos`

## Published scripting dictionary

Read `/System/Applications/Photos.app/Contents/Resources/Photos.sdef` for the complete interface: commands, parameters, return types, objects, properties, access restrictions, and relationships. This skill is an index, not a replacement for the dictionary.

The dictionary publishes two suites:

- **Standard Suite:** “Common classes and commands for all applications.”
- **Photos Suite:** “Classes and commands for Photos”.

### Selected command descriptions

Descriptions below are taken from the dictionary; this is not an exhaustive command list.

| Command | Published description |
| --- | --- |
| `import` | Import files into the library |
| `export` | Export media items to the specified location as files |
| `search` | search for items matching the search string. Identical to entering search text in the Search field in Photos |
| `add` | Add media items to an album. |
| `make` | Create a new object. Only new albums and folders can be created. |
| `delete` | Delete an object. Only albums and folders can be deleted. |
| `duplicate` | Duplicate an object. Only media items can be duplicated |

### Selected object and property descriptions

- `media item`: “A media item, such as a photo or video.”
- `album`: “An album. A container that holds media items”.
- `folder`: “A folder. A container that holds albums and other folders, but not media items”.
- Application property `selection` (read-only): “The currently selected media items in the application”.

## Use and boundaries

Read the dictionary before constructing AppleScript. Use your own local execution tools and inspect app state through its published interface. Rook does not execute these operations or verify their outcomes.

The dictionary describes an interface; it does not establish that Photos is running, that an operation will succeed, or that execution is authorized. macOS Automation permissions apply to the responsible execution host. A timeout does not prove a change was rolled back; inspect state before considering a retry.

The source path is local to this Mac and can become unavailable or change after an application or OS update. Internal bundled Automator scripts are not indexed here as externally published capabilities.
