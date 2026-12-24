Pod::Spec.new do |s|
  s.name           = 'StoreUpdates'
  s.version        = '1.0.0'
  s.summary        = 'Where this copy of the app was installed from'
  s.license        = 'AGPL-3.0-only'
  s.author         = 'MaxGierlachowski'
  s.homepage       = 'https://github.com/MaxGierlachowski/bunny-basket'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/MaxGierlachowski/bunny-basket.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
