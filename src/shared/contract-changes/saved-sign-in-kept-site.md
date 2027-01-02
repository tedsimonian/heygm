# Saved sign-in kept site

`gm:work:browser-event`'s `returned` event may carry `kept` beside `saved`: the kept sign-in the person chose for the task's browser when it is not the page's own site, such as one offered on a shared sign-in page.
The home's helper wake then names both the kept sign-in and the page it opened on.
An older home ignores `kept`, so its wake names only the page's site.
A computer that runs work without the change sends no `kept`, and the home's wake names only the page's site.
