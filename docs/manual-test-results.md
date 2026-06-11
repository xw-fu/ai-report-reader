# AI Report Reader - Manual Testing Checklist

## Overview

This document provides a comprehensive manual testing checklist for the AI Report Reader macOS application. These tests verify the integration of the Tauri frontend, backend server, and native macOS features.

**Date Tested:** _______________
**Tester:** _______________
**App Version:** _______________

---

## 1. Application Launch and Setup

- [ ] **App Launch**: Double-click the AI Report Reader.dmg and verify the app opens without errors
- [ ] **Settings Dialog**: On first launch, the Settings dialog appears automatically
- [ ] **File Picker**: Click "Browse..." and verify the native macOS file picker opens
- [ ] **Directory Selection**: Select a valid directory containing test reports and verify the app displays them
- [ ] **App Persists Settings**: Close and reopen the app; verify it remembers the previously selected directory
- [ ] **Window Restoration**: Close and reopen the app; verify the window size and position are restored

---

## 2. Report Discovery and Display

- [ ] **HTML Report Detection**: App displays `.html` and `.htm` files from the selected directory
- [ ] **Markdown Report Detection**: App displays `.md` and `.markdown` files from the selected directory
- [ ] **Recursive Scanning**: App finds reports in subdirectories of the root path
- [ ] **Dotfile Exclusion**: Dotfiles and dotdirs (starting with `.`) are not displayed
- [ ] **Report Count**: Verify the correct number of reports is displayed in the UI
- [ ] **Recent File Changes**: Add/remove/rename a report file; verify the app detects the change within ~1 second
- [ ] **Large Collection**: Test with a directory containing 50+ reports; verify performance remains acceptable

---

## 3. Report Viewing

- [ ] **HTML Report Rendering**: Click an HTML report; verify it renders correctly in the iframe
- [ ] **Markdown Report Rendering**: Click a Markdown report; verify it renders as formatted HTML
- [ ] **Report Scripts**: HTML reports with embedded scripts execute correctly (e.g., charts, interactive content)
- [ ] **Report Forms**: HTML reports with forms allow user input and submission
- [ ] **Report Links**: Links within reports open in the default browser or new window
- [ ] **Report Styling**: CSS styles in reports render correctly

---

## 4. Search and Filtering

- [ ] **Search Functionality**: Type in the search field and verify reports are filtered by name
- [ ] **Search Case Insensitivity**: Search results ignore case
- [ ] **Empty Search Results**: Searching for non-existent text shows an empty state message
- [ ] **Clear Search**: Clicking the clear button restores the full report list
- [ ] **Search Performance**: Search completes instantly even with 100+ reports

---

## 5. Settings and Configuration

- [ ] **Settings Dialog**: Click the settings button (⚙) to open the Settings dialog
- [ ] **Current Path Display**: The Settings dialog shows the currently selected directory path
- [ ] **Change Directory**: Click "Browse..." and select a different directory
- [ ] **Config Persistence**: Close the Settings dialog; the new directory is saved
- [ ] **Directory Navigation**: The file picker correctly navigates directories and shows report files

---

## 6. Server Lifecycle (Backend)

- [ ] **Server Startup**: App starts the backend server on port 5174 without errors
- [ ] **Port Conflict Handling**: If port 5174 is in use, the app finds an available port and continues
- [ ] **Server Health Check**: The app performs a health check and waits for the server to be ready
- [ ] **Server Shutdown**: Closing the app stops the backend server gracefully
- [ ] **Server Logging**: Check the app logs (Console.app) for backend server startup messages

---

## 7. macOS Integration

- [ ] **Menu Bar**: The app menu bar includes File, Edit, View, Window, and Help menus
- [ ] **App Menu**: Click the app name menu; verify standard macOS menu items (Preferences, About, Quit)
- [ ] **Keyboard Shortcuts**: Standard macOS shortcuts work (Cmd+Q to quit, Cmd+W to close window)
- [ ] **Dock Icon**: The app appears in the Dock with the correct icon
- [ ] **Notifications**: The app does not spam system notifications

---

## 8. UI/UX and Accessibility

- [ ] **Report List Layout**: Reports are displayed in a readable list or card format
- [ ] **Source Selector**: If multiple report sources are configured, the source selector is visible and functional
- [ ] **Empty State**: When no reports are found, an empty state message is displayed
- [ ] **Loading State**: While loading reports, a loading indicator is shown (if applicable)
- [ ] **Keyboard Navigation**: Use Tab/Shift+Tab to navigate through UI elements
- [ ] **Mouse Interaction**: Clicking report cards/items opens them
- [ ] **Responsive Layout**: Resize the window; UI elements reflow appropriately

---

## 9. Error Handling and Edge Cases

- [ ] **Invalid Directory**: Select a directory with no reports; verify the app displays an empty state
- [ ] **Permission Denied**: Select a directory without read permission; verify error is handled gracefully
- [ ] **Missing Directory**: If the saved directory is deleted, the app prompts to select a new one
- [ ] **Corrupted Report**: A report file with invalid HTML/Markdown displays safely without crashing
- [ ] **Special Characters**: Report filenames with special characters are displayed correctly
- [ ] **Very Long Names**: Report names longer than 255 characters are truncated appropriately

---

## 10. Performance and Stability

- [ ] **Memory Usage**: Monitor Activity Monitor; memory usage is stable and reasonable (<500MB)
- [ ] **CPU Usage**: App uses minimal CPU when idle
- [ ] **No Crashes**: Use the app for 5+ minutes without crashes or freezes
- [ ] **Rapid Switching**: Quickly open/close multiple reports; app remains responsive
- [ ] **Large File Handling**: Open a large HTML report (>10MB); verify it loads without hanging

---

## 11. Command-line Mode (Alternative)

- [ ] **Server-only Mode**: Run `npm start -- --root /path/to/reports` from terminal
- [ ] **Custom Port**: Run with `--port 5180` flag and verify server listens on that port
- [ ] **Web Browser Access**: Open `http://localhost:5174` (or custom port) in a web browser
- [ ] **Functionality**: Report list and search work identically in web mode vs. Tauri app

---

## 12. Build and Deployment

- [ ] **Development Build**: Run `npm run tauri dev`; app launches and functions correctly
- [ ] **Production Build**: Run `npm run tauri:build`; DMG installer is created successfully
- [ ] **DMG Installer**: Double-click the .dmg file; standard macOS installer behavior
- [ ] **Application Signing**: App is signed and notarized (if applicable)
- [ ] **Codesign Verification**: Run `codesign -v --verbose /Applications/AI\ Report\ Reader.app` in Terminal
- [ ] **Sidecar Binary**: The bundled server binary is executable and not stripped

---

## Summary

**Total Tests Passed:** _____ / _____

**Issues Found:**

1. ___________________________________________________________________________
2. ___________________________________________________________________________
3. ___________________________________________________________________________

**Notes:**

___________________________________________________________________________

___________________________________________________________________________

**Sign-off:** _______________  **Date:** _______________
