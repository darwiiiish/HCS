import sys, deeplabcut
d = sys.argv[1]
deeplabcut.video_inference_superanimal([d + "/raw.mp4"], "superanimal_quadruped", model_name="hrnet_w32",
    detector_name="fasterrcnn_resnet50_fpn_v2", max_individuals=1, dest_folder=d,
    video_adapt=True, adapt_iterations=1000, pseudo_threshold=0.1, video_adapt_batch_size=2, detector_epochs=2, pose_epochs=4, create_labeled_video=False)
