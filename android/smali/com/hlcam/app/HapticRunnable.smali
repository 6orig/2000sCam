.class public Lcom/hlcam/app/HapticRunnable;
.super Ljava/lang/Object;
.implements Ljava/lang/Runnable;

.field private final view:Landroid/view/View;

.method public constructor <init>(Landroid/view/View;)V
    .locals 0

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    iput-object p1, p0, Lcom/hlcam/app/HapticRunnable;->view:Landroid/view/View;
    return-void
.end method

.method public run()V
    .locals 3

    :try_start
    iget-object v0, p0, Lcom/hlcam/app/HapticRunnable;->view:Landroid/view/View;
    if-eqz v0, :done
    const/4 v1, 0x4
    const/4 v2, 0x2
    invoke-virtual {v0, v1, v2}, Landroid/view/View;->performHapticFeedback(II)Z
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :done

    :done
    return-void
.end method
