#import "SoulOrientationModule.h"
#import <React/RCTReloadCommand.h>
#import <UIKit/UIKit.h>

static UIInterfaceOrientationMask gSoulOrientationMask = UIInterfaceOrientationMaskPortrait;
static __weak SoulOrientationModule *gSoulOrientationOwner;

@interface SoulOrientationModule ()
@property(nonatomic, assign) BOOL invalidated;
@end

UIInterfaceOrientationMask SoulPlayerGetOrientationMask(void)
{
  return gSoulOrientationMask;
}

@implementation SoulOrientationModule

RCT_EXPORT_MODULE(SoulOrientationModule);

// Yeni köprü başlamadan önce yayınlanan yeniden yükleme bildirimini dinler.
- (instancetype)init
{
  self = [super init];
  if (self) {
    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(handleReloadCommand:)
                                                 name:RCTTriggerReloadCommandNotification
                                               object:nil];
  }
  return self;
}

// Kullanılmadan bırakılan modülün bildirim aboneliğini temizler.
- (void)dealloc
{
  [[NSNotificationCenter defaultCenter] removeObserver:self
                                                  name:RCTTriggerReloadCommandNotification
                                                object:nil];
}

// Bildirimden sonraki köprü başlangıcından önce yalnız eski örneğin kilidini bırakır.
- (void)handleReloadCommand:(NSNotification *)notification
{
  if ([NSThread isMainThread]) {
    [self invalidate];
  } else {
    dispatch_sync(dispatch_get_main_queue(), ^{
      [self invalidate];
    });
  }
}

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

+ (UIInterfaceOrientationMask)currentOrientationMask
{
  return gSoulOrientationMask;
}

// React Native, çağrıları ve invalidate işlemini aynı ana kuyrukta tamamlar.
- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

// Yalnız bu örneğe ait yön kilidini bırakıp ev sahibi uygulamanın politikasını uygular.
- (void)invalidate
{
  self.invalidated = YES;
  [[NSNotificationCenter defaultCenter] removeObserver:self
                                                  name:RCTTriggerReloadCommandNotification
                                                object:nil];
  if (gSoulOrientationOwner != self) {
    return;
  }
  gSoulOrientationOwner = nil;
  gSoulOrientationMask = UIInterfaceOrientationMaskPortrait;
  UIApplication *app = [UIApplication sharedApplication];
  UIWindow *window = [self topViewController].view.window;
  UIInterfaceOrientationMask hostMask = [app supportedInterfaceOrientationsForWindow:window];
  if (@available(iOS 16.0, *)) {
    if (hostMask != 0) {
      [self updateOrientationWithMask:hostMask];
    } else {
      [self notifySupportedOrientationsChanged];
    }
  } else {
    // Donanım yönünü zorlamadan ev sahibinin desteklediği yönleri yeniden değerlendirir.
    [UIViewController attemptRotationToDeviceOrientation];
  }
}

// Dikey moda kilitle
RCT_EXPORT_METHOD(lockToPortrait)
{
  if (self.invalidated) { return; }
  gSoulOrientationOwner = self;
  gSoulOrientationMask = UIInterfaceOrientationMaskPortrait;
  if (@available(iOS 16.0, *)) {
    [self updateOrientationWithMask:UIInterfaceOrientationMaskPortrait];
  } else {
    [self setLegacyOrientation:UIInterfaceOrientationPortrait];
  }
}

// Yatay moda kilitle
RCT_EXPORT_METHOD(lockToLandscape)
{
  if (self.invalidated) { return; }
  gSoulOrientationOwner = self;
  gSoulOrientationMask = UIInterfaceOrientationMaskLandscape;
  if (@available(iOS 16.0, *)) {
    [self updateOrientationWithMask:UIInterfaceOrientationMaskLandscape];
  } else {
    [self setLegacyOrientation:UIInterfaceOrientationLandscapeRight];
  }
}

// Tüm yönlendirmeleri serbest bırak
RCT_EXPORT_METHOD(unlockAllOrientations)
{
  if (self.invalidated) { return; }
  gSoulOrientationOwner = self;
  gSoulOrientationMask = UIInterfaceOrientationMaskAllButUpsideDown;
  if (@available(iOS 16.0, *)) {
    [self updateOrientationWithMask:UIInterfaceOrientationMaskAllButUpsideDown];
  } else {
    [self setLegacyOrientation:UIInterfaceOrientationUnknown];
  }
}

// Tam ekran durum çubuğu değişikliğini yalnız geçerli modül örneği uygular.
RCT_EXPORT_METHOD(setImmersiveMode:(BOOL)enabled)
{
  if (self.invalidated) { return; }
  UIApplication *app = [UIApplication sharedApplication];
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  [app setStatusBarHidden:enabled withAnimation:UIStatusBarAnimationFade];
#pragma clang diagnostic pop
  UIViewController *root = [self topViewController];
  if ([root respondsToSelector:@selector(setNeedsStatusBarAppearanceUpdate)]) {
    [root setNeedsStatusBarAppearanceUpdate];
  }
}

- (UIWindowScene *)activeWindowScene API_AVAILABLE(ios(13.0))
{
  UIApplication *app = [UIApplication sharedApplication];
  UIWindowScene *fallback = nil;
  for (UIScene *scene in app.connectedScenes) {
    if (![scene isKindOfClass:[UIWindowScene class]]) {
      continue;
    }
    UIWindowScene *windowScene = (UIWindowScene *)scene;
    if (windowScene.activationState == UISceneActivationStateForegroundActive) {
      return windowScene;
    }
    if (!fallback) {
      fallback = windowScene;
    }
  }
  return fallback;
}

- (UIViewController *)topViewController
{
  UIApplication *app = [UIApplication sharedApplication];
  UIWindow *keyWindow = nil;
  if (@available(iOS 13.0, *)) {
    UIWindowScene *scene = [self activeWindowScene];
    for (UIWindow *window in scene.windows) {
      if (window.isKeyWindow) {
        keyWindow = window;
        break;
      }
    }
    if (!keyWindow) {
      keyWindow = scene.windows.firstObject;
    }
  }
  if (!keyWindow) {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    keyWindow = app.keyWindow;
#pragma clang diagnostic pop
  }
  UIViewController *root = keyWindow.rootViewController;
  while (root.presentedViewController) {
    root = root.presentedViewController;
  }
  return root;
}

- (void)notifySupportedOrientationsChanged
{
  UIViewController *vc = [self topViewController];
  while (vc) {
    if (@available(iOS 16.0, *)) {
      [vc setNeedsUpdateOfSupportedInterfaceOrientations];
    }
    vc = vc.parentViewController ?: vc.presentingViewController;
  }
  UIViewController *root = [self topViewController];
  UINavigationController *nav = root.navigationController;
  if (@available(iOS 16.0, *)) {
    [nav setNeedsUpdateOfSupportedInterfaceOrientations];
  }
}

// iOS 16 ve üzeri için orientation kontrolü
- (void)updateOrientationWithMask:(UIInterfaceOrientationMask)orientationMask API_AVAILABLE(ios(16.0))
{
  if (@available(iOS 16.0, *)) {
    [self notifySupportedOrientationsChanged];
    UIWindowScene *windowScene = [self activeWindowScene];
    if ([windowScene isKindOfClass:[UIWindowScene class]]) {
      UIWindowSceneGeometryPreferencesIOS *geometryPreferences =
          [[UIWindowSceneGeometryPreferencesIOS alloc] initWithInterfaceOrientations:orientationMask];
      [windowScene requestGeometryUpdateWithPreferences:geometryPreferences
                                           errorHandler:^(NSError *_Nonnull error) {
                                             NSLog(@"SoulOrientationModule geometry update error: %@", error);
                                           }];
    } else {
      NSLog(@"SoulOrientationModule: WindowScene not found.");
    }
  }
}

// iOS 13–15 için eski yöntem
- (void)setLegacyOrientation:(UIInterfaceOrientation)orientation
{
  [[UIDevice currentDevice] setValue:@(orientation) forKey:@"orientation"];
  [UIViewController attemptRotationToDeviceOrientation];
}

@end
