const { withAppBuildGradle } = require('expo/config-plugins')

// Release builds are signed with the shared Google Play upload key (PKCS12) so a newer build installs over the old one.
// CI passes BUNNY_STORE_FILE, BUNNY_STORE_PASSWORD, BUNNY_KEY_ALIAS and BUNNY_KEY_PASSWORD from the repository
// secrets ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS and ANDROID_KEY_PASSWORD.
// Store and key password are the same for the shared key; alias defaults to "upload".
// Without BUNNY_STORE_FILE the debug key is used.
const UPLOAD = `
        upload {
            storeFile file(System.getenv('BUNNY_STORE_FILE') ?: 'debug.keystore')
            storeType 'pkcs12'
            storePassword System.getenv('BUNNY_STORE_PASSWORD') ?: System.getenv('BUNNY_KEY_PASSWORD')
            keyAlias System.getenv('BUNNY_KEY_ALIAS') ?: 'upload'
            keyPassword System.getenv('BUNNY_KEY_PASSWORD') ?: System.getenv('BUNNY_STORE_PASSWORD')
        }`

const RELEASE_BLOCK = /(release \{[^}]*?)signingConfig signingConfigs\.debug/

module.exports = function withUploadSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    const gradle = mod.modResults.contents
    if (gradle.includes('BUNNY_STORE_FILE')) return mod
    if (!gradle.includes('    signingConfigs {') || !RELEASE_BLOCK.test(gradle)) {
      throw new Error('withUploadSigning: signing config of the template not found')
    }
    mod.modResults.contents = gradle
      .replace('    signingConfigs {', '    signingConfigs {' + UPLOAD)
      .replace(RELEASE_BLOCK, "$1signingConfig System.getenv('BUNNY_STORE_FILE') ? signingConfigs.upload : signingConfigs.debug")
    return mod
  })
}
