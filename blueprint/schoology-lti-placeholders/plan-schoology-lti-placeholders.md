# Overview
* Create placeholder destinations for the Schoology app registration form.
* Defer working LTI authentication and Schoology data access.
* Show a clear development message at each destination.
* Preserve the existing dashboard and demo features.

# Expected behavior
* Visitors can open `/lti/launch`, `/lti/login`, and `/lti/callback`.
* Each page says “Schoology integration is under development.”
* Pages do not authenticate users or process LTI launches.
* Public URLs become reachable after deployment; registration acceptance is unverified.

# Changes
* Add three placeholder pages with a shared message.
* Provide the corresponding HTTPS URLs for registration.
* Verify the pages build successfully.
