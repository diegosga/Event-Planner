import React from 'react';
import 'bootstrap/dist/css/bootstrap.css';
import Carousel from 'react-bootstrap/Carousel';
import 'bootstrap/dist/css/bootstrap.min.css';

import image1 from '../../assets/fotos/salao-para-casamento.jpg';
import image2 from '../../assets/fotos/images.jpg';
import image3 from '../../assets/fotos/salao-para-casamento.jpg';

export default function DarkVariantExample() {
  return (
    <Carousel data-bs-theme="dark">
      <Carousel.Item>
        <img
          className="img-fluid w-25 mx-auto d-block"
          src={image1}
          alt="First slide"
        />
       
      </Carousel.Item>
      <Carousel.Item>
        <img
          className="img-fluid w-25 mx-auto d-block"
          src={image2}
          alt="Second slide"
        />
      
      </Carousel.Item>
      <Carousel.Item>
        <img
          className="img-fluid w-25 mx-auto d-block"
          src={image3}
          alt="Third slide"
        />
        
      </Carousel.Item>
    </Carousel>
  );
}
