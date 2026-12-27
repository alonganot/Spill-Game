# Adds the purchase tests to the Xcode project, on the runner only: the project in the repo stays as it is.
require 'xcodeproj'

path = 'ios/App/App.xcodeproj'
project = Xcodeproj::Project.open(path)
app = project.targets.find { |t| t.name == 'App' }
tests = project.new_target(:unit_test_bundle, 'PurchaseTests', :ios, '18.4')
group = project.main_group.new_group('PurchaseTests', '../PurchaseTests')
tests.add_file_references([group.new_file('PurchaseTests.swift')])
tests.add_resources([group.new_file('Products.storekit')])
tests.add_dependency(app)
tests.build_configurations.each do |config|
  config.build_settings.merge!(
    'TEST_HOST' => '$(BUILT_PRODUCTS_DIR)/App.app/App',
    'BUNDLE_LOADER' => '$(TEST_HOST)',
    'PRODUCT_BUNDLE_IDENTIFIER' => 'com.spill.game.tests',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'SWIFT_VERSION' => '5.0'
  )
end
project.save
scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(app, tests)
scheme.save_as(path, 'PurchaseTests', true)
