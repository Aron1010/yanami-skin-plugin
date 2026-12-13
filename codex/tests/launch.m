// The notification recipient is tested with fabricated clients only.
#define main observerMain
#import "../native/Observer.m"
#undef main
#include <assert.h>
@interface Fake : NSObject
@property(copy) NSString *bundleIdentifier;
@property(strong) NSURL *executableURL;
@property(strong) NSDate *launchDate;
@property pid_t processIdentifier;
@property(getter=isTerminated) BOOL terminated;
@property BOOL decline;
@property NSInteger closes;
@end
@implementation Fake
- (BOOL)terminate { self.closes++;return !self.decline; }
- (BOOL)activateWithOptions:(NSApplicationActivationOptions)flags {return YES;}
@end
@interface Probe:Observer
@property BOOL hasOther;
@property(copy) NSString *stage;
@end
@implementation Probe
- (BOOL)otherSession:(pid_t)exclude {return self.hasOther;}
- (void)record:(NSString *)state client:(pid_t)pid {self.stage=state;}
@end
static Fake *client(pid_t n){
    Fake *a=[Fake new];a.processIdentifier=n;a.bundleIdentifier=Bundle;
    a.executableURL=[NSURL fileURLWithPath:Executable];a.launchDate=NSDate.date;return a;
}
static NSNotification *notice(Fake *app) {
    return [NSNotification notificationWithName:@"fixture" object:nil userInfo:@{NSWorkspaceApplicationKey:app}];
}
static void runloop(double delay){
    NSDate *end=[NSDate dateWithTimeIntervalSinceNow:delay];
    while(end.timeIntervalSinceNow>0)[NSRunLoop.currentRunLoop runMode:NSDefaultRunLoopMode beforeDate:end];
}
int main(int argc,const char **argv){
    @autoreleasepool{
        Probe *p=[Probe new];
        p.armed=[NSDate dateWithTimeIntervalSinceNow:-1];p.recent=[NSMutableArray new];
        p.node=@"/bin/sh";p.entry=[NSString stringWithUTF8String:argv[1]];
        Fake *a=client(91);a.launchDate=[NSDate dateWithTimeIntervalSinceNow:-20];
        [p opened:notice(a)];assert(a.closes==0);
        Fake *b=client(92);p.hasOther=YES;
        [p opened:notice(b)];assert(b.closes==0);
        p.hasOther=NO;
        Fake *bad=client(93);bad.executableURL=[NSURL fileURLWithPath:@"/other"];
        [p opened:notice(bad)];assert(bad.closes==0);
        Fake *c=client(94);c.decline=YES;
        [p opened:notice(c)];[p closed:notice(c)];assert(c.closes==1 && !p.pending && !p.session);
        Fake *d=client(95);
        [p opened:notice(d)];[p opened:notice(d)];assert(d.closes==1 && p.pending);
        [p closed:notice(c)];assert(p.pending);
        [p closed:notice(d)];runloop(.42);assert(p.session.running);
        Fake *reopened=client(96);
        [p opened:notice(reopened)];[p opened:notice(reopened)];assert(reopened.closes==0&&p.sessionClient==96);
        [p closed:notice(reopened)];runloop(1.1);
        [p opened:notice(reopened)];assert(reopened.closes==0 && p.recent.count==1 && !p.session);
        puts("PASS skip active sessions, no forced exit, one handoff, no restart loop");
    }
}
