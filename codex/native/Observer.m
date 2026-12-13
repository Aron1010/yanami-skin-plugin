#import <AppKit/AppKit.h>
#import <unistd.h>

// A per-user Aqua agent. Nothing is launched at login or when it is installed.
// The only action is a single handoff of a newly opened official ChatGPT.app.
static NSString * const Bundle = @"com.openai.codex";
static NSString * const Executable = @"/Applications/ChatGPT.app/Contents/MacOS/ChatGPT";
static BOOL isClient(NSRunningApplication *a) {
    return a && [a.bundleIdentifier isEqualToString:Bundle] && [a.executableURL.path isEqualToString:Executable];
}
@interface Observer : NSObject
@property(copy) NSString *node;
@property(copy) NSString *entry;
@property(copy) NSString *statePath;
@property(strong) NSTask *session;
@property(strong) NSRunningApplication *pending;
@property(assign) pid_t lastHandled;
@property(assign) pid_t sessionClient;
@property(assign) NSInteger generation;
@property(strong) NSDate *armed;
@property(strong) NSMutableArray<NSDate *> *recent;
@end
@implementation Observer
- (BOOL)otherSession:(pid_t)exclude {
    for (NSRunningApplication *other in [NSRunningApplication runningApplicationsWithBundleIdentifier:Bundle]) {
        if (isClient(other) && other.processIdentifier!=exclude && !other.terminated) return YES;
    }
    return NO;
}
- (void)record:(NSString *)state client:(pid_t)pid {
    NSDictionary *event=@{@"stage":state,@"client":@(pid),@"agent":@(getpid()),@"time":@([[NSDate date] timeIntervalSince1970])};
    NSData *data=[NSJSONSerialization dataWithJSONObject:event options:0 error:nil];
    [data writeToFile:self.statePath options:NSDataWritingAtomic error:nil];
}
- (void)start {
    self.armed=[NSDate date];self.recent=[NSMutableArray new];
    NSNotificationCenter *events=[NSWorkspace sharedWorkspace].notificationCenter;
    [events addObserver:self selector:@selector(opened:) name:NSWorkspaceDidLaunchApplicationNotification object:nil];
    [events addObserver:self selector:@selector(closed:) name:NSWorkspaceDidTerminateApplicationNotification object:nil];
    for(NSRunningApplication *open in [NSRunningApplication runningApplicationsWithBundleIdentifier:Bundle]){
        if(isClient(open)&&!open.terminated)self.lastHandled=open.processIdentifier;
    }
    [self record:@"armed" client:self.lastHandled];
}
- (void)opened:(NSNotification *)notification {
    NSRunningApplication *app=notification.userInfo[NSWorkspaceApplicationKey];
    if(!isClient(app)||app.isTerminated)return;
    pid_t pid=app.processIdentifier;
    if(self.session.isRunning){
        if(!self.sessionClient){
            self.sessionClient=pid;self.lastHandled=pid;
            [self record:@"themed" client:pid];
            [app activateWithOptions:0];
        }
        return;
    }
    if(self.pending || pid<=1 || pid==self.lastHandled)return;
    self.lastHandled=pid;
    // A new launch supersedes a delayed handoff even if it will be skipped.
    ++self.generation;
    // Do not disturb any existing instance, including an additional profile.
    if([self otherSession:pid]){[self record:@"additional instance skipped" client:pid];return;}
    NSDate *date=app.launchDate;
    // Ignore sessions already running when the service was installed.
    if(!date||[date compare:self.armed]==NSOrderedAscending||-date.timeIntervalSinceNow>6.0)return;
    if(![[NSFileManager defaultManager] isExecutableFileAtPath:self.node]||
       ![[NSFileManager defaultManager] isReadableFileAtPath:self.entry])return;
    while(self.recent.count && -self.recent.firstObject.timeIntervalSinceNow>60.0)[self.recent removeObjectAtIndex:0];
    if(self.recent.count>=3){[self record:@"paused" client:pid];return;}
    // Only a normal close is requested. A refusal, late exit or another
    // intervening launch cancels the handoff. Never forcibly kill an app.
    self.pending=app;
    NSInteger ticket=++self.generation;
    [self record:@"request" client:pid];
    if(![app terminate]){
        self.pending=nil;
        [self record:@"declined" client:pid];
        return;
    }
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,7*NSEC_PER_SEC),dispatch_get_main_queue(),^{
        if(ticket==self.generation && self.pending){
            self.pending=nil;
            [self record:@"cancelled" client:pid];
        }
    });
}
- (void)closed:(NSNotification *)notification {
    NSRunningApplication *app=notification.userInfo[NSWorkspaceApplicationKey];
    pid_t pid=app.processIdentifier;
    if(pid==self.sessionClient){
        self.sessionClient=0;
        [self record:@"idle" client:pid];
        return;
    }
    if(!self.pending||self.pending.processIdentifier!=pid)return;
    self.pending=nil;
    NSInteger ticket=++self.generation;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,270*NSEC_PER_MSEC),dispatch_get_main_queue(),^{
        if(self.generation!=ticket||self.session.isRunning||[self otherSession:0])return;
        if(![[NSFileManager defaultManager] isExecutableFileAtPath:Executable])return;
        [self.recent addObject:[NSDate date]];
        NSTask *task=[NSTask new];
        task.qualityOfService=NSQualityOfServiceUserInitiated;
        task.executableURL=[NSURL fileURLWithPath:self.node];
        task.arguments=@[self.entry,@"--from-workspace",@(pid).stringValue];
        task.currentDirectoryURL=[NSURL fileURLWithPath:NSHomeDirectory()];
        task.standardInput=[NSFileHandle fileHandleWithNullDevice];
        self.session=task;self.sessionClient=0;
        task.terminationHandler=^(NSTask *finished){
            dispatch_async(dispatch_get_main_queue(),^{
                if(self.session==finished){
                    self.session=nil;self.sessionClient=0;
                    [self record:@"idle" client:0];
                }
            });
        };
        [self record:@"handoff" client:pid];
        if(![task launchAndReturnError:nil]){
            self.session=nil;
            [self record:@"launch failed" client:pid];
        }
    });
}
@end
int main(int argc,const char *argv[]){
    @autoreleasepool{
        if(argc!=4)return 2;
        __attribute__((objc_precise_lifetime)) Observer *watch=[Observer new];
        watch.node=[NSString stringWithUTF8String:argv[1]];
        watch.entry=[NSString stringWithUTF8String:argv[2]];
        watch.statePath=[NSString stringWithUTF8String:argv[3]];
        [watch start];
        [[NSRunLoop mainRunLoop] run];
        (void)watch.generation;
    }
    return 0;
}
