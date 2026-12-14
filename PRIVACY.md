# Hommik privacy

Hommik stores your email address, display name, password hash, settings and the data you choose to add, such as saved stories, watchlists, stops and calendars. PostgreSQL holds these records on the local computer when you use the school launcher. A session cookie keeps you signed in. Account preferences and personal calendar data require an authenticated request.

Calendar connections are optional. Hommik uses the link or credentials you provide to read the selected calendar. Credentials are encrypted in storage. You can choose how much of a calendar a paired wall display may show, and can disconnect a calendar or unpair a display in settings. A paired screen may hold its last authorized feed locally for limited offline use.

Hommik sends verification and reset emails through the configured SMTP relay. An account created without SMTP can be used immediately and remains marked as unconfirmed. Personal notification settings and aggregate usage analytics are opt-in.

Operational data helps diagnose source and display problems. Client error intake accepts bounded error categories and route templates and discards raw messages, stacks and full URLs. A paired screen’s diagnostic snapshot requires the owner’s consent. Hommik does not send account activity to an external analytics service.

You can export your account data or delete your account in account settings. The export excludes authentication secrets and other people’s private data. Contact the operator of a separately hosted Hommik instance to ask about that instance’s logs and backup retention.

[Data sources and licences](DATA-SOURCES.md)
