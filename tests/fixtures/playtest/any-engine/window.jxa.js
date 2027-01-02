// A window for the tests of game pictures on a Mac, in no engine HeyGM knows; `osascript` runs it.
ObjC.import("Cocoa");
const app = $.NSApplication.sharedApplication;
app.setActivationPolicy(0);
const color = (r, g, b) => $.NSColor.colorWithSRGBRedGreenBlueAlpha(r / 255, g / 255, b / 255, 1);
const window = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer(
  $.NSMakeRect(200, 200, 480, 270),
  1,
  2,
  false,
);
window.backgroundColor = color(230, 60, 20);
const right = $.NSBox.alloc.initWithFrame($.NSMakeRect(240, 0, 240, 270));
right.boxType = 4;
right.borderWidth = 0;
right.fillColor = color(20, 30, 90);
window.contentView.addSubview(right);
window.makeKeyAndOrderFront(null);
app.run;
