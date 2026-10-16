import sys, deeplabcut
d = sys.argv[1]
deeplabcut.video_inference_superanimal([d + "/raw.mp4"], "superanimal_quadruped", model_name="hrnet_w32",
    detector_name="fasterrcnn_resnet50_fpn_v2", max_individuals=1, dest_folder=d, video_adapt=False)
