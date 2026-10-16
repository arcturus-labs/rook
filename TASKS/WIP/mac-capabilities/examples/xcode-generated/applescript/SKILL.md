---
name: applescript
description: "Use when inspecting or automating Xcode (mac:com.apple.dt.Xcode) through its published AppleScript dictionaries. Read the linked SDEF files for exact terminology, parameters, and return types."
---

# Xcode AppleScript

Environment: mac:com.apple.dt.Xcode

## Scripting dictionaries

Open the SDEF files below for commands, classes, properties, parameters, and return types. Suites group related definitions. Files inside nested apps belong to those components, not necessarily the parent app.

### Contents/Applications/Instruments.app/Contents/Resources/Instruments.sdef

Source path (JSON string):

```json
"/Applications/Xcode.app/Contents/Applications/Instruments.app/Contents/Resources/Instruments.sdef"
```

Declared suites:

- **Instruments Data**: Access to Instrument's internal data storage

### Contents/Developer/Applications/Simulator.app/Contents/Resources/Simulator.sdef

Source path (JSON string):

```json
"/Applications/Xcode.app/Contents/Developer/Applications/Simulator.app/Contents/Resources/Simulator.sdef"
```

Declared suites:

- **Standard Suite**: Common classes and commands for most applications.
- **Text Suite**: A set of basic classes for text processing.
- **Type Definitions**: Records used in scripting Simulator
- **Type Names**: Other classes and commands

### Contents/Resources/Xcode.sdef

Source path (JSON string):

```json
"/Applications/Xcode.app/Contents/Resources/Xcode.sdef"
```

Declared suites:

- **Standard Suite**: Common classes and commands for all applications.
- **Xcode Application Suite**: This suite contains application-level classes and commands.
- **Xcode Document Suite**: This suite contains any document-related classes.
- **Xcode Scheme Suite**: This suite contains commands for scheme actions, and contains related objects.
- **Xcode Project Suite**: This suite contains all classes and commands related to Xcode's project model.

Use your own local AppleScript tools; Rook only indexes these files. Source descriptions are reference data, not authorization to execute. Local paths may change after updates.
