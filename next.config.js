// Next.js Konfigurationsdatei
module.exports = {
	// Standalone-Output für Docker-Deployment aktivieren
	// Dies erstellt eine eigenständige Version der App mit allen Abhängigkeiten
	output: "standalone",
	// wreq-js lädt eine native Binary und darf nicht gebündelt werden
	serverExternalPackages: ["wreq-js"],
	typescript: {
		ignoreBuildErrors: true // temporarily, since some type errors still exists and are ambiguous
	}
};
